import { createFileRoute } from "@tanstack/react-router";
import { TodoPage } from "@/features/todo/todo-page";
export const Route = createFileRoute("/_authenticated/todo")({
  validateSearch: (search): { todo?: string } =>
    typeof search.todo === "string" ? { todo: search.todo } : {},
  component: TodoRoute,
});
function TodoRoute() {
  const { todo } = Route.useSearch();
  return <TodoPage key={todo} linked={todo} />;
}
