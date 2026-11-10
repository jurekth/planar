import { WorkStatus } from "@/components/work-status";
import { useState } from "react";
import { Link } from "@tanstack/react-router";
import { useWorkspace } from "@/mocks/workspace-store";
import { GroupHeading } from "@/components/view-layout";
import { OriginBadge } from "@/components/origin-badge";
export function WorkflowRuns({ workflowId }: { workflowId?: string }) {
  const s = useWorkspace();
  const [scope, setScope] = useState("team");
  const [source, setSource] = useState("all");
  const [showPath, setShowPath] = useState(false);
  const runs = s.workflowRuns.filter(
    (r) =>
      (!workflowId || r.workflowId === workflowId) &&
      (s.teamId === "all" || r.teamId === s.teamId) &&
      (scope === "all" ||
        (scope === "team" && s.currentUser.teamIds.includes(r.teamId)) ||
        (scope === "mine" && r.nodes.some((n) => n.ownerId === s.userId))) &&
      (source === "all" || r.origin.kind === source),
  );
  return (
    <>
      <GroupHeading title="Workflow runs" count={runs.length} />
      <div className="list-toolbar gap-2">
        <details>
          <summary className="tab-pill">Display</summary>
          <label className="display-menu">
            <input
              type="checkbox"
              checked={showPath}
              onChange={(event) => setShowPath(event.target.checked)}
            />{" "}
            Step states
          </label>
        </details>
        <select
          className="pipeline-filter"
          aria-label="Workflow run ownership scope"
          value={scope}
          onChange={(e) => setScope(e.target.value)}
        >
          <option value="mine">Mine</option>
          <option value="team">My team</option>
          <option value="all">All</option>
        </select>
        <select
          className="pipeline-filter"
          aria-label="Workflow run source"
          value={source}
          onChange={(e) => setSource(e.target.value)}
        >
          {["all", "human", "automation", "event", "schedule"].map((t) => (
            <option key={t}>{t}</option>
          ))}
        </select>
      </div>
      {runs.map((r) => (
        <Link
          key={r.id}
          to="/workflow-run/$runId"
          params={{ runId: r.id }}
          className="data-row"
        >
          <span className="row-id">{r.test ? "TEST" : r.id}</span>
          <span className="row-title">
            {s.workflows.find((w) => w.id === r.workflowId)?.name}
            <small className="block">
              <OriginBadge origin={r.origin} linked={false} />
            </small>
          </span>
          {showPath && (
            <>
              <span
                className="path-strip"
                aria-label={r.nodes.map((n) => n.status).join(", ")}
              >
                {r.nodes.map((n) => (
                  <span key={n.nodeId} data-state={n.status} />
                ))}
              </span>{" "}
            </>
          )}

          <span className="row-meta">
            v{r.version} · <WorkStatus status={r.status} />
          </span>
          <span className="row-meta">
            ${r.nodes.reduce((a, n) => a + n.cost, 0).toFixed(2)}
          </span>
        </Link>
      ))}
    </>
  );
}
