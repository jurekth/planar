import { createFileRoute } from "@tanstack/react-router";
import { RepositoriesPage } from "@/features/work";
export const Route = createFileRoute("/_authenticated/repositories")({
  component: RepositoriesPage,
});
