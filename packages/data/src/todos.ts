import { orpc } from "./orpc";
import { useProductWorkspace } from "./workspace";
import { changeTodo, type Todo, type TodoContent } from "@newfront/domain";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";

/** Every todo, in the order they were added. */
export function useTodos() {
  const { workspaceId } = useProductWorkspace();
  return useQuery(orpc.todos.list.queryOptions({ input: { workspaceId } }));
}
/** Shows a change at once and saves it. A failed one is undone by reloading. */
export function useSaveTodo() {
  const { workspaceId } = useProductWorkspace();
  const cache = useQueryClient();
  const queryKey = orpc.todos.list.queryKey({ input: { workspaceId } });
  const mutationKey = orpc.todos.save.mutationKey();
  const save = useMutation(
    orpc.todos.save.mutationOptions({
      networkMode: "always",
      // One at a time, so quick changes to one todo reach the server in order.
      scope: { id: "todos" },
      onMutate: async ({ changes }) => {
        await cache.cancelQueries({ queryKey });
        cache.setQueryData(queryKey, (saved) =>
          changes.reduce((todos, { id, version, next }) => {
            if (!next) return todos?.filter((todo) => todo.id !== id);
            const saved = { id, version, content: next };
            return todos?.some((todo) => todo.id === id)
              ? todos.map((todo) => (todo.id === id ? saved : todo))
              : todos && [...todos, saved];
          }, saved),
        );
      },
      onSettled: () => {
        // Reloading earlier would hide changes that are still on their way.
        if (cache.isMutating({ mutationKey }) === 1)
          void cache.invalidateQueries({ queryKey });
      },
    }),
  );
  /**
   * Replaces a todo, adds one when `previous` is null, or deletes it for a null
   * `next`. Completing one that repeats also adds the next one.
   */
  return (id: string, previous: Todo | null, next: TodoContent | null) =>
    save.mutateAsync({
      workspaceId,
      changes: changeTodo(
        id,
        previous,
        next,
        cache.getQueryData(queryKey) ?? [],
      ),
    });
}
export const saveProblem = (error: unknown) =>
  error instanceof Error && "code" in error && error.code === "CONFLICT"
    ? error.message
    : "Couldn’t save. Check your connection and try again.";
