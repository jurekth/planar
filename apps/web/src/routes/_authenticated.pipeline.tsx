import { fixtureView } from "@/features/workspace";
import { useWorkspace } from "@/mocks/workspace-store";
import { ownership } from "@/mocks/pipeline";
import { OriginBadge } from "@/components/origin-badge";
import { WorkflowRuns } from "@/components/workflows/run-list";
import { createFileRoute, Link } from "@tanstack/react-router";
import { useState } from "react";
import { Bot, GitBranch } from "lucide-react";
import { useMockMode } from "@/mocks/mode";
import { runs, deployments, type Run, type Deployment } from "@/mocks/pipeline";
import {
  ViewHeader,
  ListToolbar,
  GroupHeading,
} from "@/components/view-layout";
import { PageState } from "@/components/page-state";
import { StatusIcon, type PipelineStatus } from "@/components/status-icon";
import {
  AgentAvatar,
  ApprovalBar,
  CheckList,
  LogViewer,
  RunTimeline,
} from "@/components/pipeline";
import { Dialog } from "@newfront/ui/components/dialog";
import { toast } from "@/components/toast";
export const Route = createFileRoute("/_authenticated/pipeline")({
  validateSearch: (
    s: Record<string, unknown>,
  ): { tab: "runs" | "deployments" | "approvals" } => ({
    tab: s.tab === "deployments" || s.tab === "approvals" ? s.tab : "runs",
  }),
  component: fixtureView(Pipeline, "Checks"),
});
function Pipeline() {
  const { tab } = Route.useSearch();
  const mock = useMockMode();
  const workspace = useWorkspace();
  const [scope, setScope] = useState("team");
  const [source, setSource] = useState("all");
  const [filter, setFilter] = useState("");
  const [selected, setSelected] = useState<Run | Deployment | null>(null);
  const [decisions, setDecisions] = useState<Record<string, PipelineStatus>>(
    {},
  );
  const [status, setStatus] = useState("all");
  const data =
    tab === "deployments"
      ? deployments
      : tab === "approvals"
        ? runs.filter((r) => (decisions[r.id] || r.status) === "review")
        : runs;
  const rows = mock
    ? data.filter(
        (r) =>
          r.title.toLowerCase().includes(filter.toLowerCase()) &&
          (workspace.teamId === "all" ||
            ownership[r.id]?.teamId === workspace.teamId) &&
          (scope === "all" ||
            (scope === "mine" &&
              ownership[r.id]?.ownerId === workspace.userId) ||
            (scope === "team" &&
              workspace.currentUser.teamIds.includes(
                ownership[r.id]?.teamId || "",
              ))) &&
          (source === "all" || ownership[r.id]?.origin.kind === source) &&
          (status === "all" || (decisions[r.id] || r.status) === status),
      )
    : [];
  function decide(next: PipelineStatus) {
    if (
      !selected ||
      workspace.currentUser.role === "Viewer" ||
      ownership[selected.id]?.ownerId !== workspace.userId
    )
      return;
    // Sample actions update local state; there is no backend approval endpoint.
    setDecisions((d) => ({ ...d, [selected.id]: next }));
    toast(
      next === "verified"
        ? "Sample approved locally"
        : "Sample changes requested locally",
    );
    setSelected(null);
  }
  return (
    <section>
      <ViewHeader
        title={
          tab === "runs"
            ? "Agent runs"
            : tab === "deployments"
              ? "Deployments"
              : "Needs review"
        }
        subtitle="Delivery pipeline"
      />
      <ListToolbar
        search={filter}
        onSearch={setFilter}
        searchLabel="Filter pipeline"
      >
        <nav aria-label="Pipeline views" className="flex gap-1">
          {(["runs", "deployments", "approvals"] as const).map((t) => (
            <Link
              key={t}
              to="/pipeline"
              search={{ tab: t }}
              className="tab-pill"
              aria-current={t === tab ? "page" : undefined}
            >
              {t === "runs"
                ? "Runs"
                : t === "deployments"
                  ? "Deployments"
                  : "Approvals"}
            </Link>
          ))}
        </nav>
        <select
          className="pipeline-filter"
          aria-label="Run ownership scope"
          value={scope}
          onChange={(e) => setScope(e.target.value)}
        >
          <option value="mine">Mine</option>
          <option value="team">My team</option>
          <option value="all">All</option>
        </select>
        <select
          className="pipeline-filter"
          aria-label="Run source"
          value={source}
          onChange={(e) => setSource(e.target.value)}
        >
          {["all", "human", "automation", "event", "schedule"].map((t) => (
            <option key={t}>{t}</option>
          ))}
        </select>
        <select
          className="pipeline-filter"
          aria-label="Filter by pipeline status"
          value={status}
          onChange={(e) => setStatus(e.target.value)}
        >
          <option value="all">All statuses</option>
          {["queued", "running", "review", "failed", "verified"].map((s) => (
            <option key={s} value={s}>
              {s}
            </option>
          ))}
        </select>
      </ListToolbar>
      {mock && (
        <div className="sample-notice">
          Sample pipeline · actions update this preview only.
        </div>
      )}
      <GroupHeading
        title={
          tab === "approvals"
            ? "Human review"
            : tab === "runs"
              ? "Sessions"
              : "Environments"
        }
        count={rows.length}
      />
      {!rows.length ? (
        <>
          <PageState
            kind="empty"
            title={
              filter || status !== "all"
                ? "No matching items"
                : tab === "runs"
                  ? "No agent runs yet"
                  : tab === "deployments"
                    ? "No deployments yet"
                    : "Nothing awaiting approval"
            }
            description={
              mock
                ? tab === "approvals" && !filter && status === "all"
                  ? "All sample approvals have been reviewed."
                  : "Try another search or status."
                : "No runtime or verification data is available for this workspace."
            }
          />
          {!mock && (
            <div className="text-center">
              <Link
                to="/pipeline"
                search={{ tab, mock: 1 }}
                className="tab-pill"
              >
                Preview sample pipeline
              </Link>
            </div>
          )}
        </>
      ) : (
        <div className="data-list">
          {rows.map((row) => (
            <button
              key={row.id}
              onClick={() => setSelected(row)}
              className="data-row w-full text-left"
            >
              <span className="row-id">{row.id}</span>
              <StatusIcon status={decisions[row.id] || row.status} />
              <span className="row-title">
                {row.title}
                <small className="block">
                  <OriginBadge
                    origin={ownership[row.id]!.origin}
                    linked={false}
                  />
                </small>
              </span>
              <span className="row-meta hidden sm:block">
                {"agent" in row ? row.agent : row.environment}
              </span>
              <span className="row-meta">
                {decisions[row.id] || row.status}
              </span>
              <span className="row-date">
                {"duration" in row ? row.duration : row.commit}
              </span>
            </button>
          ))}
        </div>
      )}
      {tab === "runs" && <WorkflowRuns />}
      {selected && (
        <Dialog
          title={selected.id}
          onClose={() => setSelected(null)}
          className="work-dialog"
        >
          <div className="screen-body">
            <div className="flex items-center gap-3">
              <StatusIcon status={decisions[selected.id] || selected.status} />
              <h2 className="detail-title">{selected.title}</h2>
            </div>
            <div className="mt-4 mb-8 flex flex-wrap items-center gap-4 text-xs text-muted-foreground">
              {"agent" in selected ? (
                <>
                  <AgentAvatar label={selected.agent} />
                  {selected.agent}
                  <GitBranch className="size-3.5" />
                  <code>{selected.branch}</code>
                </>
              ) : (
                <>
                  <Bot className="size-4" />
                  {selected.environment}
                  <code>{selected.commit}</code>
                </>
              )}
            </div>
            {(decisions[selected.id] || selected.status) === "review" && (
              <div
                title={
                  workspace.currentUser.role === "Viewer"
                    ? "Viewers cannot approve work."
                    : ownership[selected.id]?.ownerId !== workspace.userId
                      ? "Only the assigned reviewer can approve this sample."
                      : undefined
                }
              >
                <ApprovalBar
                  disabled={
                    workspace.currentUser.role === "Viewer" ||
                    ownership[selected.id]?.ownerId !== workspace.userId
                  }
                  onApprove={() => decide("verified")}
                  onReject={() => decide("blocked")}
                />
              </div>
            )}
            {"steps" in selected ? (
              <>
                <h3 className="mb-4 font-medium">Activity</h3>
                <RunTimeline steps={selected.steps} />
                <LogViewer lines={selected.logs} />
              </>
            ) : (
              <>
                <h3 className="mb-4 font-medium">Verification checks</h3>
                <CheckList checks={selected.checks} />
              </>
            )}
          </div>
        </Dialog>
      )}
    </section>
  );
}
