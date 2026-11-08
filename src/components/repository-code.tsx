import { useQuery } from "@tanstack/react-query";
import { getRouteApi, useNavigate } from "@tanstack/react-router";
import { GitBranch } from "lucide-react";
import { api } from "@/api/client";
import { repositoryQuery } from "@/api/repositories";
import { CloneMenu } from "@/components/clone-menu";
import { RepositoryContents } from "@/components/repository-contents";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Skeleton } from "@/components/ui/skeleton";
import { PageState, QueryFailure } from "@/components/page-state";

const repositoryRoute = getRouteApi("/$owner/$repo");

export function RepositoryCode({ path = "" }: { path?: string }) {
  const { owner, repo } = repositoryRoute.useParams();
  const { ref } = repositoryRoute.useSearch();
  const navigate = useNavigate();
  const repository = useQuery(repositoryQuery(owner, repo));
  const branches = useQuery({
    queryKey: ["branches", owner, repo],
    queryFn: async ({ signal }) => {
      const { data, error, response } = await api.GET(
        "/repos/{owner}/{repo}/branches",
        {
          params: { path: { owner, repo }, query: { limit: 50 } },
          signal,
        },
      );
      if (!response.ok || error || !data)
        throw new Error("Could not load branches.");
      return data;
    },
    retry: 1,
  });
  const metadata = repository.data;
  if (!metadata) return null; // The parent layout handles repository loading/errors.
  const selectedRef = ref || metadata.default_branch || "main";
  const selectedBranch = branches.data?.find(
    (branch) => branch.name === selectedRef,
  );

  return (
    <div className="screen-body grid gap-6 lg:grid-cols-[minmax(0,1fr)_14rem]">
      <div className="min-w-0">
        <div className="mb-4 flex flex-wrap items-center justify-between gap-3">
          <div className="flex items-center gap-2">
            <GitBranch
              className="size-4 text-muted-foreground"
              aria-hidden="true"
            />
            <label htmlFor="repository-branch" className="sr-only">
              Branch
            </label>
            <select
              id="repository-branch"
              value={selectedRef}
              disabled={!branches.data?.length}
              className="h-8 min-w-0 max-w-[min(50vw,16rem)] rounded-lg border bg-background px-2 text-sm focus-visible:outline-2 focus-visible:outline-ring"
              onChange={(event) => {
                const search = { ref: event.currentTarget.value };
                if (path)
                  void navigate({
                    to: "/$owner/$repo/tree/$",
                    params: { owner, repo, _splat: path },
                    search,
                  });
                else
                  void navigate({
                    to: "/$owner/$repo",
                    params: { owner, repo },
                    search,
                  });
              }}
            >
              {!branches.data?.some(
                (branch) => branch.name === selectedRef,
              ) && <option value={selectedRef}>{selectedRef}</option>}
              {branches.data?.map(
                (branch) =>
                  branch.name && (
                    <option key={branch.name} value={branch.name}>
                      {branch.name}
                    </option>
                  ),
              )}
            </select>
            {branches.data && (
              <span className="text-xs text-muted-foreground">
                {branches.data.length} branches
              </span>
            )}
          </div>
          {metadata.clone_url && (
            <CloneMenu key={metadata.clone_url} url={metadata.clone_url} />
          )}
        </div>
        {branches.isPending ? (
          <Skeleton
            className="h-16 w-full"
            role="status"
            aria-label="Loading branches"
          />
        ) : branches.isError ? (
          <QueryFailure
            error={branches.error}
            onRetry={() => void branches.refetch()}
          />
        ) : metadata.empty ? (
          <PageState
            kind="empty"
            title="This repository is empty"
            description="Add a first file in Forgejo to start browsing it here."
          />
        ) : !selectedBranch ? (
          <PageState
            kind="missing"
            title="Branch not found"
            description={`There is no branch named “${selectedRef}” in this repository.`}
          />
        ) : (
          <div className="flex flex-wrap items-center justify-between gap-3 rounded-md border bg-muted/40 px-3 py-2 text-sm">
            <p className="min-w-0 break-words">
              <span className="mr-2 font-semibold">
                {selectedBranch.commit?.author?.username ||
                  selectedBranch.commit?.author?.name}
              </span>
              {selectedBranch.commit?.message?.trim()}
            </p>
            <span className="font-mono text-xs text-muted-foreground">
              {selectedBranch.commit?.id?.slice(0, 7)}
            </span>
          </div>
        )}
        {!metadata.empty && selectedBranch && (
          <RepositoryContents
            owner={owner}
            repo={repo}
            selectedRef={selectedRef}
            path={path}
          />
        )}
      </div>
      <aside>
        <Card>
          <CardHeader>
            <CardTitle>About</CardTitle>
          </CardHeader>
          <CardContent className="space-y-4">
            <p>{metadata.description || "No description provided."}</p>
            {metadata.language && (
              <p className="text-sm text-muted-foreground">
                {metadata.language}
              </p>
            )}
            {metadata.website && (
              <a
                href={metadata.website}
                className="break-all text-sm text-primary hover:underline "
              >
                {metadata.website}
              </a>
            )}
          </CardContent>
        </Card>
      </aside>
    </div>
  );
}
