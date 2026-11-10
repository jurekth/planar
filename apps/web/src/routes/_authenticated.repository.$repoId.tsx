import { createFileRoute } from "@tanstack/react-router";
import { RepositoryDetail } from "@/features/repositories/repository-detail";

export const Route = createFileRoute("/_authenticated/repository/$repoId")({
  validateSearch: (search: Record<string, unknown>) => ({
    path: typeof search.path === "string" ? search.path : "",
    file: search.file === true || search.file === "true",
  }),
  component: Page,
});
function Page() {
  const { repoId } = Route.useParams();
  const { path, file } = Route.useSearch();
  return <RepositoryDetail repoId={repoId} path={path} file={file} />;
}
