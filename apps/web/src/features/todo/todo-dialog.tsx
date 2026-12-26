import type { Todo } from "@newfront/domain";
import { Button } from "@newfront/ui/components/button";
import { Checkbox } from "@newfront/ui/components/checkbox";
import {
  Dialog,
  DialogBody,
  DialogFooter,
  DialogForm,
  DialogProperties,
} from "@newfront/ui/components/dialog";
import { Input } from "@newfront/ui/components/input";
import { Textarea } from "@newfront/ui/components/textarea";
import { unscheduled, useTodoForm } from "@newfront/data/todo-form";
import { DatePicker } from "@/components/date-picker";
import { ProjectSelect } from "./project-select";
import { RepeatSelect } from "./repeat-select";
import { SubtodoEditor } from "./subtodo-editor";
import { UrgencySelect } from "./urgency-select";
import "./todo.css";

export function TodoDialog({
  todo,
  onClose,
}: {
  todo: Todo;
  onClose: () => void;
}) {
  const form = useTodoForm(todo, onClose);
  const { draft, change, pending, error } = form;
  return (
    <Dialog
      title="Edit todo"
      variant="compose"
      pending={pending}
      onClose={onClose}
    >
      <DialogForm
        onSubmit={(event) => {
          event.preventDefault();
          form.save();
        }}
      >
        <DialogBody>
          <Input
            data-autofocus
            variant="title"
            aria-label="Title"
            placeholder="Title"
            required
            maxLength={200}
            value={draft.title}
            onChange={(event) => change({ title: event.target.value })}
          />
          <Textarea
            variant="plain"
            aria-label="Notes"
            placeholder="Notes"
            maxLength={5000}
            value={draft.notes}
            onChange={(event) => change({ notes: event.target.value })}
          />
          <SubtodoEditor
            subtodos={draft.subtodos}
            onChange={(subtodos) => change({ subtodos })}
          />
        </DialogBody>
        <DialogProperties>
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
          <label className="dialog-toggle todo-done">
            <Checkbox
              checked={!!draft.done}
              onCheckedChange={(checked) => form.setDone(checked)}
            />
            Done
          </label>
        </DialogProperties>
        <DialogFooter
          start={
            <Button variant="ghost" disabled={pending} onClick={form.remove}>
              Delete
            </Button>
          }
        >
          {error && (
            <p role="alert" className="tracker-error">
              {error}
            </p>
          )}
          <Button type="submit" disabled={pending || form.incomplete}>
            {pending ? "Saving…" : "Save"}
          </Button>
        </DialogFooter>
      </DialogForm>
    </Dialog>
  );
}
