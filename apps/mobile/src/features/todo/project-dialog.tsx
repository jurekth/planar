import { useProjectForm } from "@newfront/data/todo-form";
import { maxMilestones, type Project } from "@newfront/domain";
import { Field } from "../../components/controls";
import { DatePicker } from "../../components/pickers";
import { Confirm, Editor } from "../../components/sheet";
import { LineEditor } from "./line-editor";

export function ProjectDialog({
  project,
  onSaved,
  onClose,
}: {
  /** The project to edit, or null to add one. */
  project: Project | null;
  onSaved: () => void;
  onClose: () => void;
}) {
  const form = useProjectForm(project, () => {
    onSaved();
    onClose();
  });
  const { draft, change } = form;
  return (
    <>
      <Editor
        title={project ? "Edit project" : "New project"}
        pending={form.pending}
        error={form.error}
        disabled={form.incomplete}
        saveLabel={project ? "Save" : "Create"}
        onSubmit={form.save}
        onClose={onClose}
        remove={
          project
            ? { label: "Delete", run: () => form.setDeleting(true) }
            : undefined
        }
      >
        <Field
          accessibilityLabel="Name"
          autoFocus={!project}
          placeholder="Project name"
          maxLength={100}
          value={draft.title}
          onChangeText={(title) => change({ title })}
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
      </Editor>
      {form.deleting && (
        <Confirm
          danger
          title="Delete this project?"
          description="Its milestones are deleted too. Its todos stay, without a project."
          confirmLabel="Delete"
          pending={form.pending}
          onConfirm={form.remove}
          onClose={() => form.setDeleting(false)}
        />
      )}
    </>
  );
}
