import { WorkStatus } from "@/components/work-status";
import { fixtureView } from "@/features/workspace";
import { createFileRoute, Link } from "@tanstack/react-router";
import { useState } from "react";
import { useWorkspace } from "@/mocks/workspace-store";
import { policies, tasks } from "@/mocks/workspace";
import { approvalPermission, approvalSatisfied } from "@/lib/permissions";
import { pinnedDefinition, workflowSteps } from "@/lib/workflow";
import { ViewHeader } from "@/components/view-layout";
import { OriginBadge } from "@/components/origin-badge";
import { Discussion } from "@/components/discussion";
import { PageState } from "@/components/page-state";
import "@/components/workflows/workflows.css";
export const Route = createFileRoute("/_authenticated/task/$taskId")({
  component: fixtureView(TaskDetail, "Task"),
});
function TaskDetail() {
  const { taskId } = Route.useParams();
  const s = useWorkspace();
  const [line, setLine] = useState<number>();
  const task = s.mock ? tasks.find((t) => t.id === taskId) : undefined;
  if (!task)
    return (
      <PageState
        kind="missing"
        title="Task unavailable"
        description="Choose a task from the task list. Mock data must be enabled."
      />
    );
  const item = s.attention.find((i) => i.id === task.attentionId);
  const policy = policies.find((p) => p.id === item?.policyId);
  const run = s.workflowRuns.find((r) => r.id === task.runId);
  const d = run
    ? pinnedDefinition(s.versions, run.workflowId, run.version)
    : undefined;
  const canMerge =
    !!item &&
    !!policy &&
    approvalSatisfied(item, policy, s.members) &&
    s.currentUser.role !== "Viewer" &&
    (s.currentUser.role === "Admin" ||
      s.currentUser.teamIds.includes(task.teamId));
  return (
    <section>
      <ViewHeader title={task.id} subtitle={task.title} />
      <div className="sample-notice">
        Sample task · evidence, comments and approvals are local only.
      </div>
      <div className="issue-detail-grid">
        <div className="issue-main">
          <h2 className="detail-title">{task.title}</h2>
          {d && run && (
            <div className="my-6">
              <h3 className="font-medium">Pipeline · pinned v{run.version}</h3>
              <div className="workflow-step-strip" aria-label="Pipeline steps">
                {workflowSteps(d).map((node) => {
                  const result = run.nodes.find(
                    (step) => step.nodeId === node.id,
                  );
                  const status = result?.status || "pending";
                  return (
                    <a
                      key={node.id}
                      href={`#step-${node.id}`}
                      data-active={[
                        "running",
                        "waiting on human",
                        "failed",
                      ].includes(status)}
                      data-future={status === "pending"}
                      title={`${status}${result ? ` · ${result.durationSeconds}s · $${result.cost.toFixed(2)}` : ""}`}
                    >
                      <WorkStatus status={status} compact />
                      <span>{node.name}</span>
                      {status === "waiting on human" && (
                        <span>· Waiting for review</span>
                      )}
                      {result && result.attempt > 1 && (
                        <span>
                          {result.attempt}/{result.maxAttempts}
                        </span>
                      )}
                      <span className="sr-only">{status}</span>
                    </a>
                  );
                })}
              </div>
              <Link
                className="tab-pill"
                to="/workflow-run/$runId"
                params={{ runId: run.id }}
              >
                View graph
              </Link>
            </div>
          )}
          {task.artifacts.map((a) => (
            <div key={a.kind} className="my-6">
              <h3 className="font-medium mb-3">{a.title}</h3>
              {a.kind === "diff" ? (
                a.content.split("\n").map((text, i) => (
                  <button
                    key={i}
                    className="block w-full text-left font-mono text-xs py-1"
                    onClick={() => setLine(i + 1)}
                  >
                    {i + 1} {text} <span className="row-meta">Comment</span>
                  </button>
                ))
              ) : (
                <p>{a.content}</p>
              )}
            </div>
          ))}
          {d &&
            run &&
            workflowSteps(d).map((node) => {
              const result = run.nodes.find((step) => step.nodeId === node.id);
              return (
                <section key={node.id} id={`step-${node.id}`} className="my-6">
                  <h3 className="font-medium">{node.name}</h3>
                  <p className="row-meta">
                    <WorkStatus status={result?.status || "pending"} />
                  </p>
                  {result?.artifacts.map((artifact) => (
                    <p key={artifact.id}>
                      {artifact.name}:{" "}
                      {typeof artifact.value === "object"
                        ? JSON.stringify(artifact.value)
                        : String(artifact.value)}
                    </p>
                  ))}
                  <Link
                    className="row-meta"
                    to="/workflow-run/$runId"
                    params={{ runId: run.id }}
                    search={{ node: node.id }}
                  >
                    Open step details
                  </Link>
                </section>
              );
            })}
          {line !== undefined && (
            <>
              <h3>Diff line {line}</h3>
              <Discussion targetId={`${task.id}:diff:${line}`} />
            </>
          )}
          <Discussion targetId={item?.id || task.id} />
        </div>
        <aside className="issue-properties">
          <h3>Source</h3>
          <OriginBadge origin={task.origin} />
          <h3>Automation owner</h3>
          <p>
            {task.automationOwner
              .map((a) =>
                a.kind === "team"
                  ? `${s.teams.find((t) => t.id === a.id)?.name} team`
                  : a.kind === "person"
                    ? s.members.find((m) => m.id === a.id)?.name
                    : a.id,
              )
              .join(", ")}
          </p>
          <h3>Waiting on</h3>
          <p>
            {item?.routing.ownerId
              ? s.members.find((m) => m.id === item.routing.ownerId)?.name
              : "Eligible team approvers"}
          </p>
          <h3>Approvals</h3>
          <p>
            {item?.approvals.length}/{policy?.requiredCount} ·{" "}
            {policy?.requiredRoles.join(", ")}
          </p>
          {item && (
            <span
              title={
                approvalPermission(s.currentUser, item) ||
                (item.decisionOptions?.length && !item.selectedOptionId
                  ? "Choose an option in Attention first"
                  : undefined)
              }
            >
              <button
                className="tab-pill"
                disabled={
                  !!approvalPermission(s.currentUser, item) ||
                  (!!item.decisionOptions?.length && !item.selectedOptionId)
                }
                onClick={() => {
                  const next = {
                    ...item,
                    approvals: [
                      ...item.approvals,
                      { memberId: s.userId, at: new Date().toISOString() },
                    ],
                  };
                  s.setAttention((as) =>
                    as.map((a) =>
                      a.id === item.id
                        ? {
                            ...next,
                            status: approvalSatisfied(next, policy!, s.members)
                              ? "approved"
                              : "waiting",
                          }
                        : a,
                    ),
                  );
                }}
              >
                Approve locally
              </button>
            </span>
          )}
          <span
            title={
              !canMerge
                ? "All policy approvals and eligible Member permissions are required"
                : undefined
            }
          >
            <button
              className="tab-pill"
              disabled={!canMerge}
              onClick={() =>
                s.setActivities((a) => [
                  ...a,
                  {
                    id: crypto.randomUUID(),
                    actorId: s.userId,
                    actorKind: "human",
                    targetId: task.id,
                    body: "Simulated merge recorded locally. No PR was merged.",
                    at: new Date().toISOString(),
                  },
                ])
              }
            >
              Merge (mock)
            </button>
          </span>
          <Link to="/attention" className="tab-pill">
            Routing and handoff
          </Link>
        </aside>
      </div>
    </section>
  );
}
