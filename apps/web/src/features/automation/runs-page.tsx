import { useState } from "react";
import { Link } from "@tanstack/react-router";
import { Button } from "@newfront/ui/components/button";
import { HistoryIcon } from "@newfront/ui/components/icons";
import {
  RunStateIcon,
  runStateLabels,
} from "@newfront/ui/components/indicators";
import { EmptyState } from "@newfront/ui/components/presentation";
import { Select } from "@newfront/ui/components/select";
import { PageLoading, QueryFailure } from "@/components/page-state";
import { ListToolbar, ViewHeader } from "@/components/view-layout";
import { useConfiguration, useIssues, useOverview } from "@/features/work/data";
import { timeAgo } from "@/features/cicd/data";

export function RunsPage() {
  const overview = useOverview(),
    configuration = useConfiguration(),
    issues = useIssues();
  const [search, setSearch] = useState(""),
    [state, setState] = useState("all");
  if (overview.isPending || configuration.isPending || issues.isPending)
    return <PageLoading label="Loading runs" />;
  if (overview.isError || configuration.isError || issues.isError)
    return (
      <QueryFailure
        error={overview.error ?? configuration.error ?? issues.error!}
        onRetry={() => {
          void overview.refetch();
          void configuration.refetch();
          void issues.refetch();
        }}
      />
    );

  const resources = new Map(
    configuration.data.items.map((item) => [item.id, item.definition.name]),
  );
  const issueNames = new Map<string, string>(
    issues.data.items.map((issue) => [issue.id, issue.title]),
  );
  const needle = search.trim().toLocaleLowerCase();
  const rows = overview.data.runs
    .map((run) => ({
      run,
      workflow: resources.get(run.workflowId) ?? "Deleted workflow",
      issue: run.issueId
        ? (issueNames.get(run.issueId) ?? "Deleted issue")
        : "No issue",
      origin:
        run.origin.kind === "manual"
          ? "Manual"
          : (resources.get(run.origin.triggerId) ?? "Deleted trigger"),
    }))
    .filter(
      (row) =>
        (state === "all" || row.run.state === state) &&
        [row.workflow, row.issue, row.origin, row.run.id].some((value) =>
          value.toLocaleLowerCase().includes(needle),
        ),
    )
    .sort((a, b) => b.run.createdAt.getTime() - a.run.createdAt.getTime());
  const filtered = Boolean(needle) || state !== "all";
  return (
    <section className="run-history">
      <ViewHeader title="Runs" subtitle={overview.data.runs.length} />
      <ListToolbar
        search={search}
        onSearch={setSearch}
        searchLabel="Filter runs"
      >
        <Select
          aria-label="Run status"
          value={state}
          onValueChange={setState}
          options={[
            { value: "all", label: "All statuses" },
            ...Object.entries(runStateLabels).map(([value, label]) => ({
              value,
              label,
            })),
          ]}
        />
      </ListToolbar>
      {rows.length ? (
        <>
          <div className="run-history-columns" aria-hidden="true">
            <span>Workflow</span>
            <span>Issue</span>
            <span>Status</span>
            <span>Created</span>
          </div>
          <div className="product-list">
            {rows.map(({ run, workflow, issue, origin }) => (
              <Link
                key={run.id}
                to="/runs/$runId"
                params={{ runId: run.id }}
                className="product-row run-history-row"
              >
                <span className="run-history-name">
                  <RunStateIcon state={run.state} label={false} />
                  <span>
                    <strong>{workflow}</strong>
                    <small>
                      {run.id.slice(0, 8)} · {origin}
                    </small>
                  </span>
                </span>
                <span className="run-history-issue" title={issue}>
                  {issue}
                </span>
                <span className="run-history-state">
                  {runStateLabels[run.state]}
                </span>
                <time
                  dateTime={run.createdAt.toISOString()}
                  title={run.createdAt.toLocaleString()}
                >
                  {timeAgo(run.createdAt)}
                </time>
              </Link>
            ))}
          </div>
        </>
      ) : (
        <EmptyState
          icon={<HistoryIcon size={28} />}
          title={filtered ? "No matching runs" : "No runs yet"}
          action={
            filtered && (
              <Button
                variant="secondary"
                onClick={() => {
                  setSearch("");
                  setState("all");
                }}
              >
                Clear filters
              </Button>
            )
          }
        />
      )}
    </section>
  );
}
