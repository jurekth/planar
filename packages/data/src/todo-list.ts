import { placeOf, type Project, type Todo } from "@newfront/domain";
import { useState } from "react";
import { useDisplayPreference } from "./display-preference";
import { groupTodos, todoSorts } from "./todo-sorting";
import { saveProblem, useSaveTodo } from "./todos";

/** How much of some todos is done, counting those already put away. */
function progress(todos: Todo[]) {
  const done = todos.filter(({ content }) => content.done).length;
  return todos.length ? `${done} of ${todos.length} done` : "No todos";
}

/** What the todo screen lists, in the way of sorting last chosen. */
export function useTodoList(todos: Todo[], projects: Project[]) {
  const save = useSaveTodo();
  const [error, setError] = useState<string | null>(null);
  const [savedSort, setSort] = useDisplayPreference("todo-sort", "due");
  const sort = todoSorts.find((option) => option === savedSort) ?? "due";
  // Only what was done before this visit is put away. A todo checked off now
  // stays in its place, crossed out, until the screen is opened again.
  const [putAway, setPutAway] = useState(
    () => new Set(todos.filter((t) => t.content.done).map((t) => t.id)),
  );
  const reopened = todos.filter((t) => !t.content.done && putAway.has(t.id));
  if (reopened.length)
    setPutAway(putAway.difference(new Set(reopened.map((t) => t.id))));
  const listed = todos.filter((t) => !t.content.done || !putAway.has(t.id));
  const open = todos.filter(({ content }) => !content.done).length;
  return {
    title: `${open} ${open === 1 ? "todo" : "todos"}`,
    sort,
    setSort,
    groups: groupTodos(listed, sort, projects),
    /** Put away, the latest first. */
    done: todos
      .filter((t) => t.content.done && putAway.has(t.id))
      .toSorted((a, b) => b.content.done!.localeCompare(a.content.done!)),
    /** The project to name under a todo in its group, which says so itself when sorted by project. */
    placeIn: (todo: Todo) =>
      sort === "project" ? null : placeOf(todo.content.project, projects),
    /** How much of a project, or of one of its milestones, is done. */
    progress: (id: string, milestone?: string) =>
      progress(
        todos.filter(({ content }) => {
          const place = placeOf(content.project, projects);
          return (
            place?.project.id === id &&
            (!milestone || place.milestone?.id === milestone)
          );
        }),
      ),
    error,
    /** Whether the change was saved. `error` says why when it wasn't. */
    async write(...change: Parameters<typeof save>) {
      setError(null);
      try {
        await save(...change);
        return true;
      } catch (problem) {
        setError(saveProblem(problem));
        return false;
      }
    },
  };
}
