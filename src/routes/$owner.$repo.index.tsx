import { createFileRoute } from "@tanstack/react-router";
import { RepositoryCode } from "@/components/repository-code";

export const Route = createFileRoute("/$owner/$repo/")({
  component: RepositoryCode,
});
