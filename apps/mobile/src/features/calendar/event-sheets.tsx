import {
  dayMinutes,
  dayNumber,
  type EventContent,
  type EventScope,
} from "@newfront/domain";
import { scopeLabels } from "@newfront/data/calendar";
import { repeatOptions, useEventDraft } from "@newfront/data/event-draft";
import { StyleSheet, View } from "react-native";
import { Button, Field, Problem, Row, Switch } from "../../components/controls";
import {
  ColorPicker,
  DatePicker,
  Select,
  TimePicker,
} from "../../components/pickers";
import { Editor, Sheet } from "../../components/sheet";
import { Text } from "../../components/text";

/** A day and, for a timed event, a time. */
function Moment({
  label,
  day,
  minute,
  timed,
  onChange,
}: {
  label: string;
  day: string;
  minute: number;
  timed: boolean;
  onChange: (point: number) => void;
}) {
  return (
    <View style={styles.moment}>
      <Text style={styles.label}>{label}</Text>
      <DatePicker
        label={label + " date"}
        value={day}
        onChange={(day) => onChange(dayNumber(day) * dayMinutes + minute)}
      />
      {timed && (
        <TimePicker
          label={label + " time"}
          value={minute}
          onChange={(minute) => onChange(dayNumber(day) * dayMinutes + minute)}
        />
      )}
    </View>
  );
}

/** The form for a new or saved event. */
export function EventEditor({
  initial,
  draft,
  isNew,
  pending,
  error,
  onChange,
  onSave,
  onDelete,
  onClose,
}: {
  initial: EventContent;
  draft: EventContent;
  isNew: boolean;
  pending: boolean;
  error: string | null;
  onChange: (draft: EventContent) => void;
  onSave: (content: EventContent) => void;
  onDelete: () => void;
  onClose: () => void;
}) {
  const { change, end, problem, content, ...form } = useEventDraft(
    initial,
    draft,
    onChange,
  );
  const { allDay } = draft;
  return (
    <Editor
      title={isNew ? "New event" : "Edit event"}
      pending={pending}
      error={error}
      disabled={!content}
      onClose={onClose}
      onSubmit={() => content && onSave(content)}
      remove={isNew ? undefined : { label: "Delete", run: onDelete }}
    >
      <Field
        accessibilityLabel="Title"
        placeholder="Event title"
        autoFocus={isNew}
        maxLength={120}
        value={draft.title}
        onChangeText={(title) => change({ title })}
      />
      <View style={styles.rows}>
        <Row label="All day">
          <Switch label="All day" value={allDay} onChange={form.setAllDay} />
        </Row>
        <Moment
          label="Starts"
          day={draft.day}
          minute={draft.minute}
          timed={!allDay}
          onChange={form.setStart}
        />
        <Moment
          label="Ends"
          day={end.day}
          minute={end.minute}
          timed={!allDay}
          onChange={form.setEnd}
        />
        {problem && <Problem>{problem}</Problem>}
        <Row label="Repeat">
          <Select
            label="Repeat"
            value={form.every}
            options={repeatOptions}
            onChange={form.setEvery}
          />
        </Row>
        {draft.repeat && (
          <Row label="Until">
            <DatePicker
              label="Repeat until"
              placeholder="Forever"
              min={form.untilFrom}
              value={form.until}
              onChange={form.setUntil}
              onClear={() => form.setUntil(null)}
            />
          </Row>
        )}
      </View>
      <ColorPicker
        value={draft.color}
        onChange={(color) => change({ color })}
      />
      <Field
        accessibilityLabel="Location"
        placeholder="Location"
        maxLength={200}
        value={draft.location}
        onChangeText={(location) => change({ location })}
      />
      <Field
        multiline
        accessibilityLabel="Notes"
        placeholder="Notes"
        maxLength={5000}
        value={draft.notes}
        onChangeText={(notes) => change({ notes })}
      />
    </Editor>
  );
}

/** Asks how much of a repeating event to change. */
export function ScopeSheet({
  title,
  scopes,
  pending,
  error,
  onChoose,
  onClose,
}: {
  title: string;
  scopes: EventScope[];
  pending: boolean;
  error: string | null;
  onChoose: (scope: EventScope) => void;
  onClose: () => void;
}) {
  return (
    <Sheet
      title={title}
      onClose={() => {
        if (!pending) onClose();
      }}
    >
      <View style={styles.scopes}>
        {scopes.map((scope) => (
          <Button
            key={scope}
            variant="secondary"
            label={scopeLabels[scope]}
            disabled={pending}
            onPress={() => onChoose(scope)}
          />
        ))}
      </View>
      {error && <Problem>{error}</Problem>}
    </Sheet>
  );
}

const styles = StyleSheet.create({
  rows: { gap: 4 },
  moment: {
    flexDirection: "row",
    alignItems: "center",
    gap: 6,
    minHeight: 44,
  },
  label: { flex: 1 },
  scopes: { gap: 8 },
});
