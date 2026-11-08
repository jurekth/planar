import { RowContextMenu } from "@/components/row-context-menu";
import { useQuery } from "@tanstack/react-query";
import { createFileRoute, Link } from "@tanstack/react-router";
import { useState } from "react";
import { MessageCircle, Plus } from "lucide-react";
import { issuesQuery } from "@/api/issues";
import { IssueLabels } from "@/components/issue-content";
import { buttonVariants } from "@/components/ui/button";
import { Skeleton } from "@/components/ui/skeleton";
import { PageState, QueryFailure } from "@/components/page-state";
import {
  DisplayOptions,
  GroupHeading,
  ListToolbar,
} from "@/components/view-layout";
import { PriorityIcon, StatusIcon } from "@/components/status-icon";
export const Route = createFileRoute("/$owner/$repo/issues/")({
  component: IssueList,
});
function IssueList() {
  const { owner, repo } = Route.useParams();
  const { ref, state } = Route.useSearch();
  const selectedState = state || "open";
  const [filter, setFilter] = useState("");
  const [order, setOrder] = useState("recent");
  const [labels, setLabels] = useState(true);
  const issues = useQuery(issuesQuery(owner, repo, selectedState));
  const visible = issues.data
    ?.filter(
      (i) =>
        !i.pull_request &&
        i.number &&
        `${i.number} ${i.title}`.toLowerCase().includes(filter.toLowerCase()),
    )
    .sort((a, b) =>
      order === "title" ? (a.title || "").localeCompare(b.title || "") : 0,
    );
  return (
    <section aria-label="Issues">
      <ListToolbar
        search={filter}
        onSearch={setFilter}
        searchLabel="Filter issues"
        trailing={
          <>
            <DisplayOptions>
              <label>
                Order
                <select
                  value={order}
                  onChange={(e) => setOrder(e.target.value)}
                >
                  <option value="recent">Recent first</option>
                  <option value="title">Title</option>
                </select>
              </label>
              <label>
                Show labels
                <input
                  type="checkbox"
                  checked={labels}
                  onChange={(e) => setLabels(e.target.checked)}
                />
              </label>
            </DisplayOptions>
            <Link
              to="/$owner/$repo/issues/new"
              params={{ owner, repo }}
              search={{ ref }}
              className={buttonVariants({ size: "sm" })}
            >
              <Plus className="size-3.5" />
              New issue
            </Link>
          </>
        }
      >
        <nav aria-label="Issue status" className="flex gap-1">
          <Link
            to="/$owner/$repo/issues"
            params={{ owner, repo }}
            search={{ ref }}
            className="tab-pill"
            aria-current={selectedState === "open" ? "page" : undefined}
          >
            Open
          </Link>
          <Link
            to="/$owner/$repo/issues"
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
        title={selectedState === "open" ? "Open" : "Closed"}
        count={visible?.length}
      >
        <StatusIcon status={selectedState === "open" ? "queued" : "done"} />
      </GroupHeading>
      {issues.isPending ? (
        <div className="screen-body">
          <Skeleton
            className="h-44 w-full"
            role="status"
            aria-label="Loading issues"
          />
        </div>
      ) : issues.isError ? (
        <QueryFailure
          error={issues.error}
          onRetry={() => void issues.refetch()}
        />
      ) : !visible?.length ? (
        <PageState
          kind="empty"
          title={filter ? "No matching issues" : `No ${selectedState} issues`}
          description={
            filter
              ? "Try another title or issue number."
              : "Issues in this state will appear here."
          }
        />
      ) : (
        <ol className="data-list issue-rows">
          {visible.map((issue) => (
            <li key={issue.id || issue.number}>
              <RowContextMenu
                url={`/${encodeURIComponent(owner)}/${encodeURIComponent(repo)}/issues/${issue.number}`}
              >
                <Link
                  to="/$owner/$repo/issues/$number"
                  params={{ owner, repo, number: String(issue.number) }}
                  search={{ ref, state }}
                  className="data-row"
                >
                  <PriorityIcon priority="none" />
                  <span className="row-id">#{issue.number}</span>
                  <StatusIcon
                    status={selectedState === "open" ? "queued" : "done"}
                  />
                  <span className="row-title">
                    {issue.title || "Untitled issue"}
                  </span>
                  {labels && (
                    <span className="hidden sm:block">
                      <IssueLabels labels={issue.labels} />
                    </span>
                  )}
                  {(issue.comments ?? 0) > 0 && (
                    <span className="row-meta flex items-center gap-1">
                      <MessageCircle className="size-3" />
                      {issue.comments}
                    </span>
                  )}
                  <span className="row-meta hidden md:block">
                    {issue.user?.login || "Unknown"}
                  </span>
                  <time className="row-date">
                    {issue.created_at
                      ? new Date(issue.created_at).toLocaleDateString(
                          undefined,
                          { month: "short", day: "numeric" },
                        )
                      : ""}
                  </time>
                </Link>
              </RowContextMenu>
            </li>
          ))}
        </ol>
      )}
    </section>
  );
}
