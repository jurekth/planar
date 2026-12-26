import { unscheduled, useTodoForm } from "@newfront/data/todo-form";
import { maxSubtodos, type Todo } from "@newfront/domain";
import { StyleSheet, View } from "react-native";
import { Checkbox, Field, Row } from "../../components/controls";
import { DatePicker } from "../../components/pickers";
import { Editor } from "../../components/sheet";
import { ProjectSelect, RepeatSelect } from "./choice-field";
import { LineEditor } from "./line-editor";
import { UrgencySelect } from "./urgency";

export function TodoDialog({
  todo,
  onClose,
}: {
  todo: Todo;
  onClose: () => void;
}) {
  const form = useTodoForm(todo, onClose);
  const { draft, change } = form;
  return (
    <Editor
      title="Edit todo"
      pending={form.pending}
      error={form.error}
      disabled={form.incomplete}
      onSubmit={form.save}
      onClose={onClose}
      remove={{ label: "Delete", run: form.remove }}
    >
      <Field
        accessibilityLabel="Title"
        placeholder="Title"
        maxLength={200}
        value={draft.title}
        onChangeText={(title) => change({ title })}
      />
      <Field
        multiline
        accessibilityLabel="Notes"
        placeholder="Notes"
        maxLength={5000}
        value={draft.notes}
        onChangeText={(notes) => change({ notes })}
      />
      <LineEditor
        noun="subtodo"
        lines={draft.subtodos}
        onChange={(subtodos) => change({ subtodos })}
        blank={{ done: false }}
        max={maxSubtodos}
        maxLength={200}
        isDone={({ done }) => done}
        before={({ title, done }, update) => (
          <Checkbox
            label={`Complete ${title || "subtodo"}`}
            checked={done}
            onChange={(done) => update({ done })}
          />
        )}
      />
      <View style={styles.properties}>
        <DatePicker
          label="Due date"
          placeholder="Due date"
          value={draft.due}
          onChange={(due) => change({ due })}
          onClear={() => change(unscheduled)}
        />
        {/* Once completed, the todo that followed carries the repeat. */}
        {!todo.content.done && (
          <RepeatSelect
            due={draft.due}
            repeat={draft.repeat}
            onChange={change}
          />
        )}
        <UrgencySelect
          urgency={draft.urgency}
          onChange={(urgency) => change({ urgency })}
        />
        <ProjectSelect
          place={draft.project}
          onChange={(project) => change({ project })}
        />
      </View>
      <Row label="Done">
        <Checkbox label="Done" checked={!!draft.done} onChange={form.setDone} />
      </Row>
    </Editor>
  );
}

const styles = StyleSheet.create({
  properties: { flexDirection: "row", flexWrap: "wrap", gap: 8 },
});
