import { orpc } from "./orpc";
import { useProductWorkspace } from "./workspace";
import type { Goal, GoalContent } from "@newfront/domain";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { useState } from "react";
import { recordId } from "./records";

export function useGoals() {
  const { workspaceId } = useProductWorkspace();
  return useQuery(orpc.goals.list.queryOptions({ input: { workspaceId } }));
}
/** The dialogs that add, change and delete goals. */
export function useGoalEditing() {
  const [editing, setEditing] = useState<{
    id: string;
    /** Null for a new goal. */
    goal: Goal | null;
  } | null>(null);
  const [deleting, setDeleting] = useState<Goal | null>(null);
  function close() {
    setEditing(null);
    setDeleting(null);
  }
  const save = useSaveGoal(close);
  return {
    editing,
    deleting,
    /** Takes the goal, or null for a new one. */
    open(goal: Goal | null) {
      save.reset();
      setEditing({ id: goal?.id ?? recordId(), goal });
    },
    askToDelete(goal: Goal) {
      save.reset();
      setDeleting(goal);
      setEditing(null);
    },
    close,
    ...save,
  };
}
/** Writes one goal and shows the result without loading them all again. */
export function useSaveGoal(onSaved: () => void) {
  const { workspaceId } = useProductWorkspace();
  const cache = useQueryClient();
  const queryKey = orpc.goals.list.queryKey({ input: { workspaceId } });
  const save = useMutation(
    orpc.goals.save.mutationOptions({
      networkMode: "always",
      onSuccess: (_, { id, version, next }) => {
        cache.setQueryData(queryKey, (goals) => {
          const others = goals?.filter((goal) => goal.id !== id);
          return next && others
            ? [...others, { id, version, content: next }]
            : others;
        });
        onSaved();
      },
      onError: () => cache.invalidateQueries({ queryKey }),
    }),
  );
  return {
    /** Replaces a goal, adds one when `previous` is null, or deletes it for a null `next`. */
    write: (id: string, previous: Goal | null, next: GoalContent | null) =>
      save.mutate({
        workspaceId,
        id,
        previous: previous?.version ?? null,
        version: crypto.randomUUID(),
        next,
      }),
    pending: save.isPending,
    error: !save.isError
      ? null
      : "code" in save.error && save.error.code === "CONFLICT"
        ? save.error.message
        : "Couldn’t save. Check your connection and try again.",
    reset: save.reset,
  };
}
