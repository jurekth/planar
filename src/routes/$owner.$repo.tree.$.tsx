import { createFileRoute } from "@tanstack/react-router";
import { RepositoryCode } from "@/components/repository-code";

export const Route = createFileRoute("/$owner/$repo/tree/$")({
  component: RepositoryPath,
});

function RepositoryPath() {
  const { _splat } = Route.useParams();
  return <RepositoryCode path={(_splat || "").replace(/\/+$/, "")} />;
}
