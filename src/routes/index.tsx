import { useQuery } from "@tanstack/react-query";
import { createFileRoute, Link } from "@tanstack/react-router";
import { useState } from "react";
import { Box, LockKeyhole } from "lucide-react";
import { api } from "@/api/client";
import { Skeleton } from "@/components/ui/skeleton";
import { PageState, QueryFailure } from "@/components/page-state";
import {
  DisplayOptions,
  GroupHeading,
  ListToolbar,
  ViewHeader,
} from "@/components/view-layout";
export const Route = createFileRoute("/")({ component: Home });
function Home() {
  const [filter, setFilter] = useState("");
  const [order, setOrder] = useState("recent");
  const repositories = useQuery({
    queryKey: ["repositories"],
    queryFn: async ({ signal }) => {
      const { data, error, response } = await api.GET("/user/repos", {
        params: { query: { limit: 50, order_by: "recentupdate" } },
        signal,
      });
      if (!response.ok || error || !data)
        throw Error("Could not load your projects.");
      return data;
    },
    retry: 1,
  });
  const matches = repositories.data
    ?.filter((r) =>
      `${r.name} ${r.description || ""} ${r.owner?.login}`
        .toLowerCase()
        .includes(filter.toLowerCase()),
    )
    .sort((a, b) =>
      order === "name" ? (a.name || "").localeCompare(b.name || "") : 0,
    );
  return (
    <section>
      <ViewHeader title="Projects" subtitle="Workspace" />
      <ListToolbar
        search={filter}
        onSearch={setFilter}
        searchLabel="Filter projects"
        trailing={
          <DisplayOptions>
            <label>
              Order
              <select value={order} onChange={(e) => setOrder(e.target.value)}>
                <option value="recent">Recently updated</option>
                <option value="name">Name</option>
              </select>
            </label>
          </DisplayOptions>
        }
      >
        <span className="tab-pill" aria-current="page">
          All projects
        </span>
      </ListToolbar>
      <GroupHeading title="Projects" count={repositories.data?.length} />
      {repositories.isPending ? (
        <div className="screen-body">
          <Skeleton
            className="h-44 w-full"
            role="status"
            aria-label="Loading projects"
          />
        </div>
      ) : repositories.isError ? (
        <QueryFailure
          error={repositories.error}
          onRetry={() => void repositories.refetch()}
        />
      ) : !matches?.length ? (
        <PageState
          kind="empty"
          title={filter ? "No matching projects" : "No projects yet"}
          description={
            filter
              ? "Try a different project name."
              : "Repositories available to your account will appear here."
          }
        />
      ) : (
        <div className="data-list">
          <div className="data-row text-muted-foreground" aria-hidden="true">
            <span className="row-title">Name</span>
            <span className="hidden sm:block w-2/5">Description</span>
            <span className="w-24 text-right">Updated</span>
          </div>
          {matches.map((r) => {
            const owner = r.owner?.login,
              repo = r.name;
            if (!owner || !repo) return null;
            return (
              <Link
                key={r.id}
                to={
                  owner === "demo" && repo === "hello-forgejo"
                    ? "/$owner/$repo/plan"
                    : "/$owner/$repo"
                }
                params={{ owner, repo }}
                className="data-row project-row"
              >
                <Box className="size-4 text-muted-foreground" />
                <span className="row-title">
                  {repo}
                  {r.private && (
                    <LockKeyhole className="ml-2 inline size-3 text-muted-foreground" />
                  )}
                  <small className="ml-3 font-normal text-muted-foreground">
                    {owner}
                  </small>
                </span>
                <span className="hidden sm:block w-2/5 truncate text-muted-foreground">
                  {r.description || "No description"}
                </span>
                <time className="row-date w-24 text-right">
                  {r.updated_at
                    ? new Date(r.updated_at).toLocaleDateString(undefined, {
                        month: "short",
                        day: "numeric",
                      })
                    : "—"}
                </time>
              </Link>
            );
          })}
        </div>
      )}
    </section>
  );
}
