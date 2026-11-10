import { fixtureView } from "@/features/workspace";
import { queueAutomation } from "@/lib/run-commands";
import { WorkStatus } from "@/components/work-status";
import { createFileRoute, Link } from "@tanstack/react-router";
import { useState } from "react";
import { useWorkspace } from "@/mocks/workspace-store";
import { policies } from "@/mocks/workspace";
import { automationWarnings } from "@/lib/automations";
import { triggerSummary } from "@/lib/workflow";
import { AutomationEditor } from "@/components/automation-editor";
import { ViewHeader, GroupHeading } from "@/components/view-layout";
import { PageState } from "@/components/page-state";
import { Dialog } from "@newfront/ui/components/dialog";
export const Route = createFileRoute(
  "/_authenticated/automation/$automationId",
)({
  component: fixtureView(AutomationDetail, "Automation"),
});
function AutomationDetail() {
  const { automationId } = Route.useParams();
  const s = useWorkspace();
  const [edit, setEdit] = useState(false);
  const [parameters, setParameters] = useState<string>();
  const [error, setError] = useState("");
  const a = s.automations.find((a) => a.id === automationId);
  if (!a)
    return (
      <PageState
        kind="missing"
        title="Automation unavailable"
        description="Choose a rule from Automations; mock mode is required for samples."
      />
    );
  const runs = s.automationRuns.filter((r) => r.automationId === a.id);
  const workflow = s.workflows.find((w) => w.id === a.workflowId);
  const policy = policies.find((p) => p.id === a.policyId);
  const canEdit =
    s.mock &&
    s.currentUser.role !== "Viewer" &&
    (s.currentUser.role === "Admin" ||
      s.currentUser.teamIds.includes(a.teamId));
  function runNow(params: Record<string, string> = {}) {
    if (!a || !canEdit) return;
    const result = queueAutomation(
      a,
      s.paused,
      s.automationRuns,
      s.versions,
      policy,
      params,
    );
    s.setAutomationRuns((rs) => [...rs, result.record]);
    if (result.workflowRun) {
      s.setAutomations((as) =>
        as.map((x) =>
          x.id === a.id
            ? {
                ...x,
                lastRun: new Date().toISOString(),
                budget: { ...x.budget, runs: x.budget.runs + 1 },
              }
            : x,
        ),
      );
      s.setWorkflowRuns((rs) => [...rs, result.workflowRun!]);
    }
    setParameters(undefined);
  }
  return (
    <section>
      <ViewHeader
        title={a.name}
        subtitle={s.paused ? "Globally paused" : a.status}
        actions={
          <>
            <button
              className="tab-pill"
              disabled={!canEdit}
              onClick={() =>
                s.setAutomations((as) =>
                  as.map((x) =>
                    x.id === a.id
                      ? {
                          ...x,
                          status: x.status === "paused" ? "active" : "paused",
                        }
                      : x,
                  ),
                )
              }
            >
              {a.status === "paused" ? "Activate" : "Pause"}
            </button>
            <details>
              <summary className="tab-pill">More</summary>
              <div className="display-menu">
                {" "}
                <button
                  className="tab-pill"
                  disabled={!canEdit}
                  onClick={() => setEdit(true)}
                >
                  Edit rule
                </button>{" "}
                <div className="flex gap-2 mt-4">
                  <button
                    className="tab-pill"
                    disabled={!canEdit}
                    onClick={() => runNow()}
                  >
                    Run now (mock)
                  </button>
                  <button
                    className="tab-pill"
                    disabled={!canEdit}
                    onClick={() => {
                      setParameters("{}");
                      setError("");
                    }}
                  >
                    Run with parameters
                  </button>
                </div>
              </div>
            </details>{" "}
          </>
        }
      />
      <div className="sample-notice">
        Local mock rule · manual runs create simulated queued records only.
      </div>
      <div className="screen-body">
        <p>
          {triggerSummary(a.trigger)} →{" "}
          <Link
            to="/workflow/$workflowId"
            params={{ workflowId: a.workflowId }}
            className="tab-pill"
          >
            {workflow?.name}
          </Link>{" "}
          on {a.repo}/{a.branch} · {policy?.name}
        </p>
        <div className="flex gap-3 my-3 flex-wrap row-meta">
          <span>
            {runs.length
              ? Math.round(
                  (runs.filter((r) => r.status === "succeeded").length /
                    runs.length) *
                    100,
                )
              : 0}
            % success
          </span>
          <span>
            Avg{" "}
            {runs.length
              ? Math.round(
                  runs.reduce((t, r) => t + r.durationSeconds, 0) / runs.length,
                )
              : 0}
            s
          </span>
          <span>
            Avg $
            {runs.length
              ? (runs.reduce((t, r) => t + r.cost, 0) / runs.length).toFixed(2)
              : "0.00"}
          </span>
          <span>
            {runs.reduce((t, r) => t + r.attentionCount, 0)} human attention
            items
          </span>
        </div>
        <p>
          Budget ${a.budget.spent}/${a.budget.perPeriod} · {a.budget.runs}/
          {a.budget.maxRuns} runs · {a.concurrency} concurrent ·{" "}
          {a.timeoutMinutes} minute timeout
        </p>
        {a.lastFailure && (
          <p className="overdue my-3">Last failure: {a.lastFailure}</p>
        )}
        {automationWarnings(a, policy, workflow).map((w) => (
          <p key={w} className="overdue">
            {w}
          </p>
        ))}
        {s.paused && <p className="overdue">Global kill switch is active.</p>}
      </div>
      <GroupHeading title="Run history" count={runs.length} />
      {runs.map((r) => (
        <div key={r.id} className="data-row">
          <span className="row-title">
            {r.workflowRunId ? (
              <Link
                to="/workflow-run/$runId"
                params={{ runId: r.workflowRunId }}
              >
                {r.title}
              </Link>
            ) : (
              r.title
            )}
            <small className="block row-meta">{r.reason || r.at}</small>
          </span>
          <WorkStatus status={r.status} />
          <span className="row-meta">
            {r.durationSeconds}s · ${r.cost.toFixed(2)}
          </span>
        </div>
      ))}
      {edit && <AutomationEditor initial={a} onClose={() => setEdit(false)} />}{" "}
      {parameters !== undefined && (
        <Dialog
          title="Run with parameters (mock)"
          onClose={() => setParameters(undefined)}
        >
          <div className="screen-body workspace-form">
            <label>
              Parameters (JSON object)
              <textarea
                value={parameters}
                onChange={(e) => setParameters(e.target.value)}
              />
            </label>
            {error && <p role="alert">{error}</p>}
            <button
              className="tab-pill"
              onClick={() => {
                try {
                  const p = JSON.parse(parameters);
                  if (
                    !p ||
                    typeof p !== "object" ||
                    Array.isArray(p) ||
                    Object.values(p).some((v) => typeof v !== "string")
                  )
                    throw Error("Use an object of string parameters.");
                  runNow(p);
                } catch (e) {
                  setError((e as Error).message);
                }
              }}
            >
              Queue local run
            </button>
          </div>
        </Dialog>
      )}
    </section>
  );
}
