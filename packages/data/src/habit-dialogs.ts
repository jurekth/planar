import type { Change } from "@newfront/domain";
import { useState } from "react";
import { platform } from "./orpc";
import type { Tracker } from "./tracker";

type HabitDialog = "new" | "edit" | "archive";

/** The dialogs that add, change, archive and restore habits. */
export function useHabitDialogs(
  tracker: Tracker,
  /** A habit was archived or removed, so nothing may stay on it. */
  onGone: () => void,
) {
  const [dialog, setDialog] = useState<HabitDialog | null>(null);
  /** Why the open dialog can't go ahead. */
  const [problem, setProblem] = useState<string | null>(null);
  function open(next: HabitDialog | null) {
    tracker.resetConfigure();
    setProblem(null);
    setDialog(next);
  }
  return {
    dialog,
    open,
    /** Saves changes to habits, the first of which can also take another's position. */
    save(changes: Change[], position?: string) {
      setProblem(
        tracker.saveChanges(changes, () => {
          setDialog(null);
          const { previous, next } = changes[0]!;
          if (!previous) return;
          if (position) tracker.move(previous.id, position);
          if (next && !next.archived) return;
          onGone();
          if (next)
            platform.undoable(`${next.name} archived`, () =>
              tracker.saveChanges([{ previous: next, next: previous }]),
            );
        }),
      );
    },
    props: {
      pending: tracker.configuring,
      error: problem ?? tracker.configureProblem,
      onClose: () => open(null),
    },
  };
}
