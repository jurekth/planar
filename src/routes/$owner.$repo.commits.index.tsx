import { useQuery } from "@tanstack/react-query";
import { createFileRoute, Link } from "@tanstack/react-router";
import { useState } from "react";
import { GitCommitHorizontal } from "lucide-react";
import { commitsQuery } from "@/api/commits";
import { repositoryQuery } from "@/api/repositories";
import { Skeleton } from "@/components/ui/skeleton";
import { PageState, QueryFailure } from "@/components/page-state";
import { GroupHeading, ListToolbar } from "@/components/view-layout";
export const Route = createFileRoute("/$owner/$repo/commits/")({
  component: CommitHistory,
});
function CommitHistory() {
  const { owner, repo } = Route.useParams();
  const { ref } = Route.useSearch();
  const repository = useQuery(repositoryQuery(owner, repo));
  const selectedRef = ref || repository.data?.default_branch || "main";
  const history = useQuery(commitsQuery(owner, repo, selectedRef));
  const [filter, setFilter] = useState("");
  const visible = history.data?.filter((c) =>
    `${c.sha} ${c.commit?.message} ${c.commit?.author?.name}`
      .toLowerCase()
      .includes(filter.toLowerCase()),
  );
  return (
    <section aria-label="Commit history">
      <ListToolbar
        search={filter}
        onSearch={setFilter}
        searchLabel="Filter commits"
      >
        <GitCommitHorizontal className="size-4 text-muted-foreground" />
        <span className="text-xs text-muted-foreground">
          History on <code>{selectedRef}</code>
        </span>
      </ListToolbar>
      <GroupHeading title="Commits" count={visible?.length} />
      {history.isPending ? (
        <div className="screen-body">
          <Skeleton
            className="h-44 w-full"
            role="status"
            aria-label="Loading commits"
          />
        </div>
      ) : history.isError ? (
        <QueryFailure
          error={history.error}
          onRetry={() => void history.refetch()}
        />
      ) : !visible?.length ? (
        <PageState
          kind="empty"
          title={filter ? "No matching commits" : "No commits yet"}
          description="Commits on this branch will appear here."
        />
      ) : (
        <ol className="data-list">
          {visible.map((commit) => {
            if (!commit.sha) return null;
            const time = commit.commit?.author?.date || commit.created;
            return (
              <li key={commit.sha}>
                <Link
                  to="/$owner/$repo/commits/$sha"
                  params={{ owner, repo, sha: commit.sha }}
                  search={{ ref: selectedRef }}
                  className="data-row"
                >
                  <GitCommitHorizontal className="size-4 text-muted-foreground" />
                  <code className="row-id">{commit.sha.slice(0, 7)}</code>
                  <span className="row-title">
                    {commit.commit?.message?.split("\n")[0] ||
                      "Untitled commit"}
                  </span>
                  <span className="row-meta hidden sm:block">
                    {commit.commit?.author?.name || "Unknown"}
                  </span>
                  <span className="text-xs text-status-verified">
                    +{commit.stats?.additions ?? 0}
                  </span>
                  <span className="text-xs text-status-failed">
                    −{commit.stats?.deletions ?? 0}
                  </span>
                  <time className="row-date">
                    {time
                      ? new Date(time).toLocaleDateString(undefined, {
                          month: "short",
                          day: "numeric",
                        })
                      : ""}
                  </time>
                </Link>
              </li>
            );
          })}
        </ol>
      )}
    </section>
  );
}
