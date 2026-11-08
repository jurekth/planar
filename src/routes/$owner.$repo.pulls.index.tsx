import { RowContextMenu } from "@/components/row-context-menu";
import { useQuery } from "@tanstack/react-query";
import { createFileRoute, Link } from "@tanstack/react-router";
import { useState } from "react";
import { ArrowRight } from "lucide-react";
import { pullsQuery } from "@/api/pulls";
import { IssueLabels } from "@/components/issue-content";
import { Skeleton } from "@/components/ui/skeleton";
import { PageState, QueryFailure } from "@/components/page-state";
import { GroupHeading, ListToolbar } from "@/components/view-layout";
import { StatusIcon } from "@/components/status-icon";
export const Route = createFileRoute("/$owner/$repo/pulls/")({
  component: PullList,
});
function PullList() {
  const { owner, repo } = Route.useParams();
  const { ref, state } = Route.useSearch();
  const selectedState = state || "open";
  const [filter, setFilter] = useState("");
  const pulls = useQuery(pullsQuery(owner, repo, selectedState));
  const visible = pulls.data?.filter(
    (p) =>
      p.number &&
      `${p.number} ${p.title} ${p.head?.ref}`
        .toLowerCase()
        .includes(filter.toLowerCase()),
  );
  return (
    <section aria-label="Pull requests">
      <ListToolbar
        search={filter}
        onSearch={setFilter}
        searchLabel="Filter pull requests"
      >
        <nav aria-label="Pull request status" className="flex gap-1">
          <Link
            to="/$owner/$repo/pulls"
            params={{ owner, repo }}
            search={{ ref }}
            className="tab-pill"
            aria-current={selectedState === "open" ? "page" : undefined}
          >
            Open
          </Link>
          <Link
            to="/$owner/$repo/pulls"
            params={{ owner, repo }}
            search={{ ref, state: "closed" }}
            className="tab-pill"
            aria-current={selectedState === "closed" ? "page" : undefined}
          >
            Closed
          </Link>
        </nav>
      </ListToolbar>
      <GroupHeading
        title={selectedState === "open" ? "Awaiting review" : "Closed"}
        count={visible?.length}
      />
      {pulls.isPending ? (
        <div className="screen-body">
          <Skeleton
            className="h-44 w-full"
            role="status"
            aria-label="Loading pull requests"
          />
        </div>
      ) : pulls.isError ? (
        <QueryFailure
          error={pulls.error}
          onRetry={() => void pulls.refetch()}
        />
      ) : !visible?.length ? (
        <PageState
          kind="empty"
          title={
            filter
              ? "No matching pull requests"
              : `No ${selectedState} pull requests`
          }
          description="Code proposals in this state will appear here."
        />
      ) : (
        <ol className="data-list">
          {visible.map((pull) => (
            <li key={pull.id || pull.number}>
              <RowContextMenu
                url={`/${encodeURIComponent(owner)}/${encodeURIComponent(repo)}/pulls/${pull.number}`}
              >
                <Link
                  to="/$owner/$repo/pulls/$number"
                  params={{ owner, repo, number: String(pull.number) }}
                  search={{ ref, state }}
                  className="data-row"
                >
                  <span className="row-id">#{pull.number}</span>
                  <StatusIcon
                    status={
                      pull.merged
                        ? "done"
                        : pull.state === "closed"
                          ? "canceled"
                          : pull.draft
                            ? "backlog"
                            : "review"
                    }
                  />
                  <span className="row-title">
                    {pull.title || "Untitled pull request"}
                    {pull.draft && (
                      <small className="ml-2 text-muted-foreground">
                        Draft
                      </small>
                    )}
                  </span>
                  <span className="hidden xl:flex items-center gap-1 font-mono text-xs text-muted-foreground">
                    {pull.head?.ref}
                    <ArrowRight className="size-3" />
                    {pull.base?.ref}
                  </span>
                  <span className="hidden sm:block">
                    <IssueLabels labels={pull.labels} />
                  </span>
                  <span className="row-meta">
                    {pull.changed_files ?? 0} files
                  </span>
                  <span className="text-xs text-status-verified">
                    +{pull.additions ?? 0}
                  </span>
                  <span className="text-xs text-status-failed">
                    −{pull.deletions ?? 0}
                  </span>
                  <span className="row-date">{pull.user?.login}</span>
                </Link>
              </RowContextMenu>
            </li>
          ))}
        </ol>
      )}
    </section>
  );
}
