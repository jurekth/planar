import "@/components/workflows/workflows.css";
import { fixtureView } from "@/features/workspace";
import { WorkStatus } from "@/components/work-status";
import { createFileRoute, Link } from "@tanstack/react-router";
import { useState } from "react";
import { useWorkspace } from "@/mocks/workspace-store";
import { triggerSummary } from "@/lib/workflow";
import { AutomationEditor } from "@/components/automation-editor";
import {
  ViewHeader,
  ListToolbar,
  GroupHeading,
} from "@/components/view-layout";
import { PageState } from "@/components/page-state";
import type { Automation } from "@/types/workspace";
export const Route = createFileRoute("/_authenticated/automations")({
  component: fixtureView(Automations, "Automations"),
});
function Automations() {
  const s = useWorkspace();
  const [search, setSearch] = useState("");
  const [schedule, setSchedule] = useState(false);
  const [properties, setProperties] = useState(false);
  const [edit, setEdit] = useState<Automation>();
  const rows = s.automations.filter(
    (a) =>
      (s.teamId === "all" || a.teamId === s.teamId) &&
      a.name.toLowerCase().includes(search.toLowerCase()),
  );
  const creationTeam =
    s.teamId === "all" ? s.currentUser.teamIds[0] || "platform" : s.teamId;
  const canEdit =
    s.mock &&
    s.currentUser.role !== "Viewer" &&
    (s.currentUser.role === "Admin" ||
      s.currentUser.teamIds.includes(creationTeam));
  function create() {
    const initial = s.automations.find((a) => a.teamId === creationTeam);
    if (initial)
      setEdit({
        ...structuredClone(initial),
        id: crypto.randomUUID(),
        name: "New automation",
        teamId: creationTeam,
        trigger: { type: "manual", parameters: {} },
        lastRun: undefined,
        nextRun: undefined,
        budget: { ...initial.budget, runs: 0, spent: 0 },
      });
  }
  return (
    <section>
      <ViewHeader
        title="Automations"
        subtitle={
          s.paused ? "All automations paused" : "Rules that start workflows"
        }
        actions={
          <button
            className="tab-pill"
            disabled={!canEdit}
            title={
              !canEdit
                ? "Members and Admins can create local mock rules"
                : undefined
            }
            onClick={create}
          >
            Create automation
          </button>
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
        searchLabel="Filter automations"
      >
        <details>
          <summary className="tab-pill">Display</summary>
          <label className="display-menu">
            <input
              type="checkbox"
              checked={properties}
              onChange={(event) => setProperties(event.target.checked)}
            />{" "}
            More properties
          </label>
        </details>
        <button
          className="tab-pill"
          aria-pressed={!schedule}
          onClick={() => setSchedule(false)}
        >
          Rules
        </button>
        <button
          className="tab-pill"
          aria-pressed={schedule}
          onClick={() => setSchedule(true)}
        >
          Upcoming schedules
        </button>
      </ListToolbar>
      {s.mock && (
        <div className="sample-notice">
          Sample automations · scheduler and all actions are local mocks.
        </div>
      )}
      <GroupHeading
        title={schedule ? "Upcoming starts" : "Team rules"}
        count={rows.length}
      />
      {!rows.length ? (
        <PageState
          kind="empty"
          title="No automations"
          description={
            s.mock
              ? "Try another team or create a rule."
              : "No automation backend is connected. Use ?mock=1 for samples."
          }
        />
      ) : schedule ? (
        rows
          .filter(
            (a) =>
              a.trigger.type === "schedule" &&
              a.status !== "paused" &&
              a.nextRun,
          )
          .sort((a, b) => Date.parse(a.nextRun!) - Date.parse(b.nextRun!))
          .map((a) => (
            <Link
              key={a.id}
              to="/automation/$automationId"
              params={{ automationId: a.id }}
              className="data-row"
            >
              <span className="row-title">{a.name}</span>
              <span className="row-meta">
                {a.nextRun ? new Date(a.nextRun).toLocaleString() : ""}
              </span>
              <span className="row-meta">{triggerSummary(a.trigger)}</span>
            </Link>
          ))
      ) : (
        rows.map((a) => (
          <Link
            key={a.id}
            to="/automation/$automationId"
            params={{ automationId: a.id }}
            className={`data-row automation-row ${properties ? "" : "automation-row-compact"}`}
          >
            <span className="row-title">
              {a.name}
              <small className="block row-meta">
                {triggerSummary(a.trigger)}
              </small>
            </span>
            <span className="row-meta">
              {s.workflows.find((w) => w.id === a.workflowId)?.name} · {a.agent}
            </span>
            {properties && <span className="row-meta">{a.policyId}</span>}
            <span className="row-meta">
              <WorkStatus status={s.paused ? "paused" : a.status} />
            </span>
            {properties && (
              <>
                <span className="row-meta">
                  Last{" "}
                  {a.lastRun ? new Date(a.lastRun).toLocaleDateString() : "—"} ·
                  Next{" "}
                  {a.nextRun ? new Date(a.nextRun).toLocaleDateString() : "—"}
                </span>
                <span className="row-meta">
                  {a.budget.runs} runs · ${a.budget.spent}/${a.budget.perPeriod}
                </span>{" "}
              </>
            )}
          </Link>
        ))
      )}
      {edit && (
        <AutomationEditor initial={edit} onClose={() => setEdit(undefined)} />
      )}
    </section>
  );
}
