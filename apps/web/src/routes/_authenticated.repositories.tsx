import { createFileRoute } from "@tanstack/react-router";
import { RepositoryPage } from "@/features/repositories";
export const Route = createFileRoute("/_authenticated/repositories")({
  component: RepositoryPage,
});
