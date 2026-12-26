import type { GoalMeasure } from "@newfront/domain";
import { ConfirmDialog } from "@newfront/ui/components/alert-dialog";
import type { GoalSources } from "@newfront/data/goal-measures";
import { useGoalEditing } from "@newfront/data/goals";
import { GoalEditor } from "./goal-editor";

/** Adding, changing and deleting goals. `open` takes the goal, or null for a new one. */
export function useGoalDialogs(
  sources: GoalSources,
  /** What the goals count, where that isn't a choice. */
  only?: GoalMeasure,
) {
  const { editing, deleting, open, askToDelete, close, write, pending, error } =
    useGoalEditing();
  const goal = editing?.goal;
  const dialogs = (
    <>
      {editing && (
        <GoalEditor
          key={editing.id}
          goal={editing.goal}
          only={only}
          sources={sources}
          pending={pending}
          error={error}
          onClose={close}
          remove={
            goal ? { label: "Delete", run: () => askToDelete(goal) } : undefined
          }
          onSave={(content) => write(editing.id, editing.goal, content)}
        />
      )}
      {deleting && (
        <ConfirmDialog
          title="Delete this goal?"
          description="What you recorded stays."
          confirmLabel="Delete"
          pending={pending}
          onClose={close}
          onConfirm={() => write(deleting.id, deleting, null)}
        >
          {error && (
            <p role="alert" className="tracker-error">
              {error}
            </p>
          )}
        </ConfirmDialog>
      )}
    </>
  );
  return { open, dialogs };
}
