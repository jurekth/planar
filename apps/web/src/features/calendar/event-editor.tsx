import {
  dayMinutes,
  dayNumber,
  type EventContent,
  type EventScope,
} from "@newfront/domain";
import { scopeLabels } from "@newfront/data/calendar";
import { repeatOptions, useEventDraft } from "@newfront/data/event-draft";
import { Button } from "@newfront/ui/components/button";
import { Dialog } from "@newfront/ui/components/dialog";
import { Input } from "@newfront/ui/components/input";
import { Popover, Switch } from "@newfront/ui/components/primitives";
import { Select } from "@newfront/ui/components/select";
import { Textarea } from "@newfront/ui/components/textarea";
import { ColorPicker } from "@/components/color-picker";
import { DatePicker } from "@/components/date-picker";
import { TimePicker } from "@/components/time-picker";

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
    <div className="event-row" role="group" aria-label={label}>
      <span>{label}</span>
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
    </div>
  );
}

/** The panel for a new or saved event. The grid shows the draft as it changes. */
export function EventForm({
  initial,
  draft,
  isNew,
  pending,
  error,
  onChange,
  onSave,
  onDelete,
}: {
  initial: EventContent;
  draft: EventContent;
  isNew: boolean;
  pending: boolean;
  error: string | null;
  onChange: (draft: EventContent) => void;
  onSave: (content: EventContent) => void;
  onDelete: () => void;
}) {
  const { change, end, problem, content, ...form } = useEventDraft(
    initial,
    draft,
    onChange,
  );
  const { allDay } = draft;
  return (
    <form
      className="event-form"
      onSubmit={(e) => {
        e.preventDefault();
        if (!pending && content) onSave(content);
      }}
    >
      <Popover.Title className="sr-only">
        {isNew ? "New event" : "Edit event"}
      </Popover.Title>
      <Input
        data-autofocus
        variant="title"
        aria-label="Title"
        placeholder="Event title"
        required
        maxLength={120}
        value={draft.title}
        onChange={(e) => change({ title: e.target.value })}
      />
      <div className="event-rows">
        <label className="event-row">
          <span>All day</span>
          <Switch.Root checked={allDay} onCheckedChange={form.setAllDay}>
            <Switch.Thumb />
          </Switch.Root>
        </label>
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
        {problem && (
          <p role="alert" className="tracker-error">
            {problem}
          </p>
        )}
        <div className="event-row">
          <span>Repeat</span>
          <Select
            aria-label="Repeat"
            value={form.every}
            options={repeatOptions}
            onValueChange={(every) => form.setEvery(every as typeof form.every)}
          />
        </div>
        {draft.repeat && (
          <div className="event-row">
            <span>Until</span>
            <DatePicker
              label="Repeat until"
              placeholder="Forever"
              min={form.untilFrom}
              value={form.until}
              onChange={form.setUntil}
              onClear={() => form.setUntil(null)}
            />
          </div>
        )}
        <div className="event-row">
          <span>Color</span>
          <ColorPicker
            value={draft.color}
            onChange={(color) => change({ color })}
          />
        </div>
      </div>
      <Input
        aria-label="Location"
        placeholder="Location"
        maxLength={200}
        value={draft.location}
        onChange={(e) => change({ location: e.target.value })}
      />
      <Textarea
        aria-label="Notes"
        placeholder="Notes"
        maxLength={5000}
        rows={2}
        value={draft.notes}
        onChange={(e) => change({ notes: e.target.value })}
      />
      {error && (
        <p role="alert" className="tracker-error">
          {error}
        </p>
      )}
      <footer>
        {!isNew && (
          <Button
            className="event-delete"
            variant="ghost"
            disabled={pending}
            onClick={onDelete}
          >
            Delete
          </Button>
        )}
        <Popover.Close render={<Button variant="ghost" disabled={pending} />}>
          Cancel
        </Popover.Close>
        <Button type="submit" disabled={pending || !content}>
          {pending ? "Saving…" : "Save"}
        </Button>
      </footer>
    </form>
  );
}

/** Asks how much of a repeating event to change. */
export function ScopeDialog({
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
    <Dialog title={title} size="sm" pending={pending} onClose={onClose}>
      <div className="event-scopes">
        {scopes.map((scope) => (
          <Button
            key={scope}
            size="lg"
            variant="secondary"
            disabled={pending}
            onClick={() => onChoose(scope)}
          >
            {scopeLabels[scope]}
          </Button>
        ))}
        {error && (
          <p role="alert" className="tracker-error">
            {error}
          </p>
        )}
      </div>
    </Dialog>
  );
}
