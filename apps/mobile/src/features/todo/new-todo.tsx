import { unscheduled, useNewTodo } from "@newfront/data/todo-form";
import type { TodoContent } from "@newfront/domain";
import { useState } from "react";
import { StyleSheet, View } from "react-native";
import { Button, Field } from "../../components/controls";
import { DatePicker } from "../../components/pickers";
import { useTheme } from "../../lib/theme";
import { ProjectSelect, RepeatSelect } from "./choice-field";
import { UrgencySelect } from "./urgency";

/** One field, and once it is used also what else to set about the todo. */
export function NewTodo({
  onAdd,
}: {
  /** Whether it was saved. */
  onAdd: (content: TodoContent) => Promise<boolean>;
}) {
  const theme = useTheme();
  const form = useNewTodo(onAdd);
  const { schedule, setSchedule } = form;
  const [used, setUsed] = useState(false);
  const add = () => {
    if (!form.incomplete) form.add();
  };
  return (
    <View style={[styles.form, used && { backgroundColor: theme.card }]}>
      <View style={styles.line}>
        <Field
          accessibilityLabel="New todo"
          placeholder="Add a todo"
          maxLength={200}
          // Stays ready for the next one.
          submitBehavior="submit"
          returnKeyType="done"
          value={form.title}
          onChangeText={form.setTitle}
          onSubmitEditing={add}
          onFocus={() => setUsed(true)}
          style={styles.field}
        />
        {used && (
          <Button label="Add" disabled={form.incomplete} onPress={add} />
        )}
      </View>
      {used && (
        <View style={styles.properties}>
          <DatePicker
            label="Due date"
            placeholder="Due date"
            value={schedule.due}
            onChange={(due) => setSchedule({ ...schedule, due })}
            onClear={() => setSchedule(unscheduled)}
          />
          {schedule.due && (
            <RepeatSelect {...schedule} onChange={setSchedule} />
          )}
          <UrgencySelect urgency={form.urgency} onChange={form.setUrgency} />
          <ProjectSelect place={form.project} onChange={form.setProject} />
        </View>
      )}
    </View>
  );
}

const styles = StyleSheet.create({
  form: { gap: 8, marginHorizontal: -8, padding: 8, borderRadius: 22 },
  line: { flexDirection: "row", gap: 8 },
  field: { flex: 1 },
  properties: { flexDirection: "row", flexWrap: "wrap", gap: 8 },
});
