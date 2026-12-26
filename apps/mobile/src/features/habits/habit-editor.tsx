import { habitTypes, useHabitDraft } from "@newfront/data/habit-draft";
import type { Activity, Change } from "@newfront/domain";
import { useState } from "react";
import { StyleSheet, View } from "react-native";
import { FigureInput } from "../../components/amount";
import { Field, Problem, Row, Segmented } from "../../components/controls";
import { ColorPicker, Select } from "../../components/pickers";
import { Editor } from "../../components/sheet";
import { Text } from "../../components/text";
import { useTheme } from "../../lib/theme";
import { IconPicker } from "./icon-picker";

/** Adds a habit, or changes one. */
export function HabitEditor({
  item,
  items,
  unused = false,
  onSave,
  ...props
}: {
  /** Null for a new habit. */
  item: Activity | null;
  items: Activity[];
  /** Without entries, so it can be removed rather than only archived. */
  unused?: boolean;
  onSave: (change: Change, position?: string) => void;
  pending: boolean;
  error: string | null;
  onClose: () => void;
}) {
  const theme = useTheme();
  const { draft, ready, full, ...form } = useHabitDraft(item, items);
  const [position, setPosition] = useState<string | undefined>(item?.id);
  /** Why the typed amount can't be used. */
  const [problem, setProblem] = useState<string>();
  return (
    <Editor
      {...props}
      title={item ? "Edit habit" : "New habit"}
      disabled={!ready}
      remove={
        item && unused
          ? {
              label: "Remove",
              run: () => onSave({ previous: item, next: null }),
            }
          : undefined
      }
      archive={
        item
          ? () => onSave({ previous: item, next: { ...item, archived: true } })
          : undefined
      }
      onSubmit={() => onSave({ previous: item, next: draft }, position)}
    >
      <View style={styles.name}>
        <IconPicker
          value={draft.icon}
          color={theme.hues[draft.color]}
          onChange={form.setIcon}
          disabled={props.pending}
        />
        <Field
          accessibilityLabel="Name"
          placeholder="Name"
          autoFocus={!item}
          maxLength={40}
          value={form.name}
          onChangeText={form.setName}
          style={styles.fill}
        />
      </View>
      <View style={styles.group}>
        <Text>Color</Text>
        <ColorPicker
          value={draft.color}
          onChange={form.setColor}
          disabled={props.pending}
        />
      </View>
      {/* Saved entries depend on the type and unit, so both stay fixed. */}
      {!item && (
        <Segmented
          label="Type"
          options={habitTypes}
          value={draft.kind}
          onChange={form.setKind}
        />
      )}
      {full.shown && (
        <View>
          {!item && (
            <Row label="Unit">
              <Field
                accessibilityLabel="Unit"
                placeholder="km, pages, glasses…"
                autoCapitalize="none"
                maxLength={12}
                value={form.unit}
                onChangeText={form.setUnit}
                style={styles.unit}
              />
            </Row>
          )}
          <Row label="Full color at">
            <View style={styles.full}>
              <FigureInput
                key={draft.kind}
                label="Full color at"
                value={full.value}
                onChange={full.onChange}
                onProblem={setProblem}
                time={full.time}
                max={full.max}
              />
              {draft.unit && <Text tone="muted">{draft.unit}</Text>}
            </View>
          </Row>
          {problem && full.value === undefined && <Problem>{problem}</Problem>}
        </View>
      )}
      {item && items.length > 1 && (
        <Row label="Position">
          <Select
            label="Position"
            value={position}
            onChange={setPosition}
            options={items.map(({ id }, i) => ({
              value: id,
              label: String(i + 1),
            }))}
          />
        </Row>
      )}
    </Editor>
  );
}

const styles = StyleSheet.create({
  fill: { flex: 1 },
  name: { flexDirection: "row", alignItems: "center", gap: 8 },
  group: { gap: 10 },
  unit: { flexShrink: 1, minHeight: 40, minWidth: 190, paddingVertical: 6 },
  full: { flexDirection: "row", alignItems: "center", gap: 8 },
});
