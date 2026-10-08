import { useQuery } from "@tanstack/react-query";
import { createFileRoute, Link, Outlet, useMatch } from "@tanstack/react-router";
import { BookOpen, CircleDot, Code, Columns3, GitFork, GitPullRequest, History, Star } from "lucide-react";
import { repositoryQuery } from "@/api/repositories";
import { Badge } from "@/components/ui/badge";
import { Skeleton } from "@/components/ui/skeleton";
import { QueryFailure } from "@/components/page-state";

export const Route = createFileRoute("/$owner/$repo")({
  validateSearch: (search: Record<string, unknown>): { ref?: string } =>
    typeof search.ref === "string" && search.ref ? { ref: search.ref } : {},
  component: RepositoryLayout,
});

const tabClass = "inline-flex shrink-0 items-center gap-2 border-b-2 border-transparent px-3 py-3 text-sm hover:bg-muted sm:px-4 [&.active]:border-orange-500 [&.active]:font-semibold";

function RepositoryLayout() {
  const { owner, repo } = Route.useParams();
  const { ref } = Route.useSearch();
  const search = { ref };
  const treeMatch = useMatch({ from: "/$owner/$repo/tree/$", shouldThrow: false });
  const repository = useQuery(repositoryQuery(owner, repo));

  if (repository.isPending) return <Skeleton className="h-40 w-full" role="status" aria-label="Loading repository" />;
  if (repository.isError) {
    return <QueryFailure error={repository.error} onRetry={() => void repository.refetch()} />;
  }
  const metadata = repository.data;

  return (
    <section>
      <div className="mb-5 flex flex-wrap items-center justify-between gap-4">
        <div className="flex min-w-0 items-center gap-2">
          <BookOpen className="size-5 shrink-0 text-muted-foreground" aria-hidden="true" />
          <h1 className="break-all text-xl">
            <span className="text-muted-foreground">{owner}</span> /{" "}
            <Link to={owner === "demo" && repo === "hello-forgejo" ? "/$owner/$repo/plan" : "/$owner/$repo"} params={{ owner, repo }} search={search} className="font-semibold text-blue-600 hover:underline dark:text-blue-400">{metadata.name || repo}</Link>
          </h1>
          <Badge variant="outline">{metadata.private ? "Private" : "Public"}</Badge>
          {metadata.archived && <Badge variant="secondary">Archived</Badge>}
        </div>
        <div className="flex items-center gap-4 text-sm text-muted-foreground">
          <span className="inline-flex items-center gap-1.5"><Star className="size-4" aria-hidden="true" />{metadata.stars_count ?? 0} stars</span>
          <span className="inline-flex items-center gap-1.5"><GitFork className="size-4" aria-hidden="true" />{metadata.forks_count ?? 0} forks</span>
        </div>
      </div>
      <nav aria-label="Repository navigation" className="mb-6 flex max-w-full overflow-x-auto overscroll-x-contain border-b [scrollbar-width:thin]">
        <Link to="/$owner/$repo/plan" params={{ owner, repo }} search={search} activeOptions={{ includeSearch: false }} className={tabClass}><Columns3 className="size-4" aria-hidden="true" />Project space</Link>
        <Link to="/$owner/$repo" params={{ owner, repo }} search={search} activeOptions={{ exact: true, includeSearch: false }} aria-current={treeMatch ? "page" : undefined} className={treeMatch ? `${tabClass} active` : tabClass}><Code className="size-4" aria-hidden="true" />Code</Link>
        <Link to="/$owner/$repo/issues" params={{ owner, repo }} search={search} activeOptions={{ includeSearch: false }} className={tabClass}><CircleDot className="size-4" aria-hidden="true" />Issues <Badge variant="secondary">{metadata.open_issues_count ?? 0}</Badge></Link>
        <Link to="/$owner/$repo/pulls" params={{ owner, repo }} search={search} activeOptions={{ includeSearch: false }} className={tabClass}><GitPullRequest className="size-4" aria-hidden="true" />Pull requests <Badge variant="secondary">{metadata.open_pr_counter ?? 0}</Badge></Link>
        <Link to="/$owner/$repo/commits" params={{ owner, repo }} search={search} activeOptions={{ includeSearch: false }} className={tabClass}><History className="size-4" aria-hidden="true" />Commits</Link>
      </nav>
      <Outlet />
    </section>
  );
}
