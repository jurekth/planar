import { WorkStatus } from "@/components/work-status";
import "@/components/workflows/workflows.css";
import { fixtureView } from "@/features/workspace";
import { createFileRoute, Link } from "@tanstack/react-router";
import { useState } from "react";
import { useWorkspace } from "@/mocks/workspace-store";
import { triggerSummary } from "@/lib/workflow";
import {
  ViewHeader,
  ListToolbar,
  GroupHeading,
} from "@/components/view-layout";
import { PageState } from "@/components/page-state";
import { Dialog } from "@newfront/ui/components/dialog";
export const Route = createFileRoute("/_authenticated/workflows")({
  component: fixtureView(Workflows, "Workflows"),
});
function Workflows() {
  const s = useWorkspace();
  const [search, setSearch] = useState("");
  const [templates, setTemplates] = useState(false);
  const [templateSearch, setTemplateSearch] = useState("");
  const [properties, setProperties] = useState(false);
  const canEdit =
    s.mock &&
    s.currentUser.role !== "Viewer" &&
    (s.teamId === "all" ||
      s.currentUser.role === "Admin" ||
      s.currentUser.teamIds.includes(s.teamId));
  const rows = s.workflows.filter(
    (w) =>
      (s.teamId === "all" || w.teamId === s.teamId) &&
      w.name.toLowerCase().includes(search.toLowerCase()),
  );
  function copy(id: string) {
    const w = s.workflows.find((w) => w.id === id)!;
    s.setWorkflows((a) => [
      ...a,
      {
        ...structuredClone(w),
        id: crypto.randomUUID(),
        name: `${w.name} copy`,
        teamId:
          s.teamId === "all" ? s.currentUser.teamIds[0] || w.teamId : s.teamId,
        status: "draft",
        editedAt: new Date().toISOString(),
      },
    ]);
    setTemplates(false);
  }
  return (
    <section>
      <ViewHeader
        title="Workflows"
        subtitle="Reusable agent and human pipelines"
        actions={
          <span
            title={
              !canEdit
                ? "Mock mode and Member or Admin permissions required"
                : undefined
            }
          >
            <button
              className="tab-pill"
              disabled={!canEdit}
              onClick={() => setTemplates(true)}
            >
              New workflow
            </button>
          </span>
        }
      />
      <nav className="list-toolbar" aria-label="Workflow views">
        <Link className="tab-pill" to="/workflows">
          Definitions
        </Link>
        <Link className="tab-pill" to="/automations">
          Rules
        </Link>
      </nav>
      <ListToolbar
        search={search}
        onSearch={setSearch}
        searchLabel="Filter workflows"
      >
        <details>
          <summary className="tab-pill">Display</summary>
          <label className="display-menu">
            <input
              type="checkbox"
              checked={properties}
              onChange={(e) => setProperties(e.target.checked)}
            />{" "}
            More properties
          </label>
        </details>
        <span className="row-meta">
          {s.teamId === "all"
            ? "All teams"
            : s.teams.find((t) => t.id === s.teamId)?.name}
        </span>
      </ListToolbar>
      {s.mock && (
        <div className="sample-notice">
          Sample workflows · definitions and runs update local preview state.
        </div>
      )}
      <GroupHeading title="Library" count={rows.length} />
      {!rows.length ? (
        <PageState
          kind="empty"
          title="No workflows"
          description={
            s.mock
              ? "Choose another team or create from a template."
              : "Workflow definitions have no backend yet. Preview with ?mock=1."
          }
        />
      ) : (
        rows.map((w) => {
          const versions = s.versions.filter((v) => v.workflowId === w.id);
          const runs = s.workflowRuns.filter((r) => r.workflowId === w.id);
          return (
            <Link
              key={w.id}
              to="/workflow/$workflowId"
              params={{ workflowId: w.id }}
              className={`data-row workflow-list-row ${properties ? "" : "workflow-list-compact"}`}
            >
              <span className="row-title">{w.name}</span>
              <span className="row-meta">
                {w.nodes
                  .filter((n) => n.type === "trigger")
                  .map((n) =>
                    n.type === "trigger"
                      ? triggerSummary(n.config.trigger)
                      : "",
                  )
                  .join(", ")}
              </span>
              <span className="row-meta">
                <WorkStatus status={w.status} compact /> v
                {Math.max(0, ...versions.map((v) => v.version))}
              </span>
              {properties && (
                <>
                  <span className="row-meta">
                    {s.automations.filter((a) => a.workflowId === w.id).length}{" "}
                    rules · {runs.length} runs
                  </span>
                </>
              )}
              <span className="row-meta">
                {runs.length
                  ? `${Math.round((runs.filter((r) => r.status === "succeeded").length / runs.length) * 100)}% success`
                  : "No runs"}
              </span>
              {properties && (
                <>
                  <span className="row-meta">
                    {runs.length
                      ? `Avg $${(runs.reduce((sum, r) => sum + r.nodes.reduce((a, n) => a + n.cost, 0), 0) / runs.length).toFixed(2)} · ${Math.round(runs.reduce((sum, r) => sum + r.nodes.reduce((a, n) => a + n.durationSeconds, 0), 0) / runs.length)}s`
                      : "—"}
                  </span>
                </>
              )}
              <span className="row-meta">
                {s.teams.find((t) => t.id === w.teamId)?.name} ·{" "}
                {new Date(w.editedAt).toLocaleDateString()}
              </span>
            </Link>
          );
        })
      )}
      {templates && (
        <Dialog title="New workflow" onClose={() => setTemplates(false)}>
          <div className="screen-body">
            <input
              data-autofocus
              className="mb-4"
              aria-label="Find template"
              placeholder="Find template…"
              value={templateSearch}
              onChange={(event) => setTemplateSearch(event.target.value)}
            />
            {s.workflows
              .filter((w) =>
                [
                  "bug",
                  "dependencies",
                  "ci",
                  "security",
                  "docs",
                  "parallel",
                ].includes(w.id),
              )
              .filter((w) =>
                w.name.toLowerCase().includes(templateSearch.toLowerCase()),
              )
              .map((w) => (
                <button
                  className="data-row w-full text-left"
                  key={w.id}
                  onClick={() => copy(w.id)}
                >
                  {w.name}
                </button>
              ))}
          </div>
        </Dialog>
      )}
    </section>
  );
}
