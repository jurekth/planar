import "@/components/workflows/workflows.css";
/** Mock-only actions mutate local WorkspaceProvider state; no backend commands are sent. */
import { validCron } from "@/lib/schedule";
import { useState } from "react";
import { useWorkspace } from "@/mocks/workspace-store";
import { policies, triggerCandidates } from "@/mocks/workspace";
import {
  automationPolicyIssue,
  automationWarnings,
  dryRunMatches,
  validAutomationLimits,
} from "@/lib/automations";
import { singleAgentWorkflow, validateWorkflow } from "@/lib/workflow";
import { Dialog } from "@newfront/ui/components/dialog";
import type { Automation, Trigger } from "@/types/workspace";
export function AutomationEditor({
  initial,
  onClose,
}: {
  initial: Automation;
  onClose: () => void;
}) {
  const s = useWorkspace();
  const [a, setA] = useState(structuredClone(initial));
  const [preview, setPreview] = useState(false);
  const canEdit =
    s.mock &&
    s.currentUser.role !== "Viewer" &&
    (s.currentUser.role === "Admin" ||
      s.currentUser.teamIds.includes(a.teamId));
  const policy = policies.find((p) => p.id === a.policyId);
  const workflow = s.workflows.find((w) => w.id === a.workflowId);
  const warnings = automationWarnings(a, policy, workflow);
  const errors = workflow
    ? validateWorkflow(workflow, policy).filter((i) => i.severity === "error")
    : [];
  function update(next: Partial<Automation>) {
    setA((x) => ({ ...x, ...next }));
  }
  function trigger(next: Partial<Trigger>) {
    setA((x) => ({ ...x, trigger: { ...x.trigger, ...next } as Trigger }));
  }
  function family(type: Trigger["type"]) {
    update({
      trigger:
        type === "issue"
          ? { type, event: "created", excludeAgentCreated: true }
          : type === "schedule"
            ? {
                type,
                cron: "0 2 * * *",
                timezone: "Europe/Berlin",
                description: "Nightly at 02:00",
              }
            : type === "event"
              ? { type, event: "ci failed", branch: "main" }
              : type === "chained"
                ? { type, workflowId: "ci", outcome: "succeeded" }
                : { type, parameters: {} },
    });
  }
  return (
    <Dialog title="Automation rule" onClose={onClose} className="work-dialog">
      <div className="screen-body workspace-form">
        <p className="sample-notice">
          Local mock editor · saving does not configure a scheduler or start an
          agent.
        </p>
        <fieldset disabled={!canEdit} className="workspace-form">
          <label>
            Name
            <input
              value={a.name}
              onChange={(e) => update({ name: e.target.value })}
            />
          </label>
          <div className="rule-sentence">
            When{" "}
            <select
              aria-label="Trigger family"
              value={a.trigger.type}
              onChange={(e) => family(e.target.value as Trigger["type"])}
            >
              {["issue", "schedule", "event", "chained", "manual"].map((t) => (
                <option key={t}>{t}</option>
              ))}
            </select>{" "}
            → run{" "}
            <select
              aria-label="Workflow"
              value={a.workflowId}
              onChange={(e) => update({ workflowId: e.target.value })}
            >
              {s.workflows
                .filter(
                  (w) => w.status === "published" || w.id === a.workflowId,
                )
                .map((w) => (
                  <option key={w.id} value={w.id}>
                    {w.name}
                  </option>
                ))}
            </select>{" "}
            on{" "}
            <input
              aria-label="Repository"
              value={a.repo}
              onChange={(e) => update({ repo: e.target.value })}
            />{" "}
            /{" "}
            <input
              aria-label="Branch"
              value={a.branch}
              onChange={(e) => update({ branch: e.target.value })}
            />{" "}
            with{" "}
            <select
              aria-label="Checkpoint policy"
              value={a.policyId}
              onChange={(e) => update({ policyId: e.target.value })}
            >
              {policies.map((p) => (
                <option key={p.id} value={p.id}>
                  {p.name}
                </option>
              ))}
            </select>
          </div>
          <button
            className="tab-pill"
            onClick={() => {
              if (policy) {
                const w = singleAgentWorkflow(a.teamId, policy, a.trigger);
                s.setWorkflows((ws) => [...ws, w]);
                update({ workflowId: w.id });
              }
            }}
          >
            Quick-create single-agent workflow
          </button>
          <label>
            Team
            <select
              value={a.teamId}
              onChange={(e) => update({ teamId: e.target.value })}
            >
              {s.teams
                .filter(
                  (t) =>
                    s.currentUser.role === "Admin" ||
                    s.currentUser.teamIds.includes(t.id),
                )
                .map((t) => (
                  <option key={t.id} value={t.id}>
                    {t.name}
                  </option>
                ))}
            </select>
          </label>
          {a.trigger.type === "issue" && (
            <>
              <label>
                Issue event
                <select
                  value={a.trigger.event}
                  onChange={(e) =>
                    trigger({ event: e.target.value as "created" })
                  }
                >
                  {["created", "labeled", "assigned", "status"].map((t) => (
                    <option key={t}>{t}</option>
                  ))}
                </select>
              </label>
              {(
                ["issueType", "label", "priority", "project", "status"] as const
              ).map((key) => (
                <label key={key}>
                  {key}
                  <input
                    value={
                      a.trigger.type === "issue" ? a.trigger[key] || "" : ""
                    }
                    onChange={(e) => trigger({ [key]: e.target.value })}
                  />
                </label>
              ))}
              <label>
                <span>
                  <input
                    type="checkbox"
                    checked={a.trigger.excludeAgentCreated}
                    onChange={(e) =>
                      trigger({ excludeAgentCreated: e.target.checked })
                    }
                  />{" "}
                  Exclude agent-created issues (loop protection)
                </span>
              </label>
            </>
          )}
          {a.trigger.type === "schedule" && (
            <>
              <label>
                Recurrence
                <select
                  value={a.trigger.cron}
                  onChange={(e) =>
                    trigger({
                      cron: e.target.value,
                      description: e.target.selectedOptions[0]?.text || "",
                    })
                  }
                >
                  {[
                    ["0 * * * *", "Hourly"],
                    ["0 2 * * *", "Nightly at 02:00"],
                    ["0 9 * * 1", "Mondays at 09:00"],
                    ["0 9 * * 1-5", "Weekdays at 09:00"],
                  ].map(([v, l]) => (
                    <option key={v} value={v}>
                      {l}
                    </option>
                  ))}
                </select>
              </label>
              <label>
                Cron expression
                <input
                  value={a.trigger.cron}
                  onChange={(e) => trigger({ cron: e.target.value })}
                />
              </label>
              <label>
                Timezone
                <select
                  value={a.trigger.timezone}
                  onChange={(e) => trigger({ timezone: e.target.value })}
                >
                  {[
                    "Europe/Berlin",
                    "UTC",
                    "America/New_York",
                    "Asia/Tokyo",
                  ].map((t) => (
                    <option key={t}>{t}</option>
                  ))}
                </select>
              </label>
            </>
          )}
          {a.trigger.type === "event" && (
            <label>
              Event
              <select
                value={a.trigger.event}
                onChange={(e) =>
                  trigger({ event: e.target.value as "ci failed" })
                }
              >
                {[
                  "pr opened",
                  "pr updated",
                  "ci failed",
                  "deployment failed",
                  "deployment verified",
                  "alert",
                  "webhook",
                  "merge",
                ].map((t) => (
                  <option key={t}>{t}</option>
                ))}
              </select>
            </label>
          )}
          {a.trigger.type === "chained" && (
            <>
              <label>
                Preceding workflow
                <select
                  value={a.trigger.workflowId}
                  onChange={(e) => trigger({ workflowId: e.target.value })}
                >
                  {s.workflows.map((w) => (
                    <option key={w.id} value={w.id}>
                      {w.name}
                    </option>
                  ))}
                </select>
              </label>
              <label>
                Outcome
                <select
                  value={a.trigger.outcome}
                  onChange={(e) =>
                    trigger({ outcome: e.target.value as "succeeded" })
                  }
                >
                  <option>succeeded</option>
                  <option>failed</option>
                </select>
              </label>
              {a.trigger.workflowId === a.workflowId && (
                <p className="overdue">
                  Loop risk: a workflow cannot start itself without external
                  rate limiting.
                </p>
              )}
            </>
          )}
          <details>
            <summary>Advanced</summary>
            <div className="workspace-form mt-3">
              {(["perRun", "perPeriod", "maxRuns"] as const).map((key) => (
                <label key={key}>
                  {key}
                  <input
                    type="number"
                    min={1}
                    value={a.budget[key]}
                    onChange={(e) =>
                      update({
                        budget: { ...a.budget, [key]: Number(e.target.value) },
                      })
                    }
                  />
                </label>
              ))}
              <label>
                Budget period
                <select
                  value={a.budget.period}
                  onChange={(e) =>
                    update({
                      budget: { ...a.budget, period: e.target.value as "week" },
                    })
                  }
                >
                  {["day", "week", "month"].map((t) => (
                    <option key={t}>{t}</option>
                  ))}
                </select>
              </label>
              <label>
                Concurrency limit
                <input
                  type="number"
                  min={1}
                  value={a.concurrency}
                  onChange={(e) =>
                    update({ concurrency: Number(e.target.value) })
                  }
                />
              </label>
              <label>
                Timeout (minutes)
                <input
                  type="number"
                  min={1}
                  value={a.timeoutMinutes}
                  onChange={(e) =>
                    update({ timeoutMinutes: Number(e.target.value) })
                  }
                />
              </label>
              <label>
                Retry attempts
                <input
                  type="number"
                  min={1}
                  max={10}
                  value={a.retry.maxAttempts}
                  onChange={(e) =>
                    update({
                      retry: {
                        ...a.retry,
                        maxAttempts: Number(e.target.value),
                      },
                    })
                  }
                />
              </label>
              <label>
                Retry delay (seconds)
                <input
                  type="number"
                  min={0}
                  value={a.retry.delaySeconds}
                  onChange={(e) =>
                    update({
                      retry: {
                        ...a.retry,
                        delaySeconds: Number(e.target.value),
                      },
                    })
                  }
                />
              </label>
            </div>
            <label>
              Default decision and review owner
              <select
                value={
                  a.routing.eligible[0]
                    ? `${a.routing.eligible[0].kind}:${a.routing.eligible[0].id}`
                    : ""
                }
                onChange={(e) => {
                  const [kind, id] = e.target.value.split(":");
                  update({
                    routing: {
                      ...a.routing,
                      ownerId: kind === "person" ? id : undefined,
                      eligible: [{ kind: kind as "person", id: id! }],
                    },
                  });
                }}
              >
                {s.members
                  .filter((m) => m.role !== "Viewer")
                  .map((m) => (
                    <option key={m.id} value={`person:${m.id}`}>
                      {m.name}
                    </option>
                  ))}
                {s.teams.map((t) => (
                  <option key={t.id} value={`team:${t.id}`}>
                    {t.name} team
                  </option>
                ))}
                {["Security approver", "Release approver"].map((r) => (
                  <option key={r} value={`role:${r}`}>
                    {r}
                  </option>
                ))}
              </select>
            </label>
            <label>
              Notify on failure
              <select
                multiple
                value={a.notify.map((n) => n.id)}
                onChange={(e) =>
                  update({
                    notify: Array.from(e.target.selectedOptions, (o) => ({
                      kind: "person",
                      id: o.value,
                    })),
                  })
                }
              >
                {s.members.map((m) => (
                  <option key={m.id} value={m.id}>
                    {m.name}
                  </option>
                ))}
              </select>
            </label>
          </details>
        </fieldset>
        {workflow && workflow.teamId !== a.teamId && (
          <p role="alert">
            Choose a workflow owned by this team, or copy a template into the
            team first.
          </p>
        )}
        {warnings.map((w) => (
          <p className="overdue" key={w}>
            {w}
          </p>
        ))}
        {errors.map((e) => (
          <p className="overdue" key={e.id}>
            {e.message}
          </p>
        ))}
        <p className="row-meta">
          Usage ${a.budget.spent}/${a.budget.perPeriod} · {a.budget.runs}/
          {a.budget.maxRuns} runs this {a.budget.period}
        </p>
        <div className="flex gap-2">
          <button className="tab-pill" onClick={() => setPreview(true)}>
            Dry run / preview matches
          </button>
          <button
            className="tab-pill"
            disabled={
              !canEdit ||
              !a.name.trim() ||
              !workflow ||
              errors.length > 0 ||
              !!automationPolicyIssue(a, policy, workflow) ||
              workflow?.teamId !== a.teamId ||
              a.concurrency < 1 ||
              !validAutomationLimits(a) ||
              (a.trigger.type === "schedule" && !validCron(a.trigger.cron))
            }
            onClick={() => {
              s.setAutomations((as) =>
                as.some((x) => x.id === a.id)
                  ? as.map((x) => (x.id === a.id ? a : x))
                  : [...as, a],
              );
              onClose();
            }}
          >
            Save local rule
          </button>
        </div>
        {preview && (
          <Dialog
            title="Dry run · no work started"
            className="workflow-side-panel"
            onClose={() => setPreview(false)}
          >
            <div className="screen-body">
              {dryRunMatches(a, triggerCandidates).map((m) => (
                <p className="data-row" key={m.id}>
                  {m.title}
                  <small className="block row-meta">{m.reason}</small>
                </p>
              ))}
              {!dryRunMatches(a, triggerCandidates).length && (
                <p>No matching sample candidates.</p>
              )}
            </div>
          </Dialog>
        )}
      </div>
    </Dialog>
  );
}
