import { maxMilestones, type Project } from "@newfront/domain";
import { ConfirmDialog } from "@newfront/ui/components/alert-dialog";
import { Button } from "@newfront/ui/components/button";
import {
  Dialog,
  DialogBody,
  DialogFooter,
  DialogForm,
} from "@newfront/ui/components/dialog";
import { Input } from "@newfront/ui/components/input";
import { useProjectForm } from "@newfront/data/todo-form";
import { DatePicker } from "@/components/date-picker";
import { LineEditor } from "./line-editor";
import "./todo.css";

export function ProjectDialog({
  project,
  onSaved,
  onClose,
}: {
  /** The project to edit, or null to add one. */
  project: Project | null;
  onSaved?: () => void;
  onClose: () => void;
}) {
  const form = useProjectForm(project, () => {
    onSaved?.();
    onClose();
  });
  const { draft, change, pending, error } = form;
  return (
    <Dialog
      title={project ? "Edit project" : "New project"}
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
            aria-label="Name"
            placeholder="Project name"
            required
            maxLength={100}
            value={draft.title}
            onChange={(event) => change({ title: event.target.value })}
          />
          <LineEditor
            noun="milestone"
            lines={draft.milestones}
            onChange={(milestones) => change({ milestones })}
            blank={{ due: null }}
            max={maxMilestones}
            maxLength={100}
            after={({ title, due }, update) => (
              <DatePicker
                label={`Date of ${title || "milestone"}`}
                placeholder="Date"
                value={due}
                onChange={(due) => update({ due })}
                onClear={() => update({ due: null })}
              />
            )}
          />
        </DialogBody>
        <DialogFooter
          start={
            project && (
              <Button
                variant="ghost"
                disabled={pending}
                onClick={() => form.setDeleting(true)}
              >
                Delete
              </Button>
            )
          }
        >
          {error && (
            <p role="alert" className="tracker-error">
              {error}
            </p>
          )}
          <Button type="submit" disabled={pending || form.incomplete}>
            {pending ? "Saving…" : project ? "Save" : "Create"}
          </Button>
        </DialogFooter>
      </DialogForm>
      {form.deleting && (
        <ConfirmDialog
          title="Delete this project?"
          description="Its milestones are deleted too. Its todos stay, without a project."
          confirmLabel="Delete"
          pending={pending}
          onConfirm={form.remove}
          onClose={() => form.setDeleting(false)}
        />
      )}
    </Dialog>
  );
}
