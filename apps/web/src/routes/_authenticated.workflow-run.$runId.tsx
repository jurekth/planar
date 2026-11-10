import { WorkStatus } from "@/components/work-status";
import { fixtureView } from "@/features/workspace";
/** Mock-only actions mutate local WorkspaceProvider state; no backend commands are sent. */
import { createFileRoute, Link } from "@tanstack/react-router";
import { lazy, Suspense, useState, useEffect } from "react";
import { useWorkspace } from "@/mocks/workspace-store";
import { policies } from "@/mocks/workspace";
import { approvalPermission, approvalSatisfied } from "@/lib/permissions";
import { pinnedDefinition } from "@/lib/workflow";
import { ViewHeader } from "@/components/view-layout";
import { PageLoading, PageState } from "@/components/page-state";
import { OriginBadge } from "@/components/origin-badge";
import { Discussion } from "@/components/discussion";
import { LogViewer, RunTimeline } from "@/components/pipeline";
import type {
  AttentionItem,
  NodeRunState,
  WorkflowRun,
} from "@/types/workspace";
const Graph = lazy(() => import("@/components/workflows/graph"));
export const Route = createFileRoute("/_authenticated/workflow-run/$runId")({
  validateSearch: (search: Record<string, unknown>): { node?: string } => ({
    node: typeof search.node === "string" ? search.node : undefined,
  }),
  component: fixtureView(RunView, "Workflow run"),
});
function RunView() {
  const { runId } = Route.useParams();
  const s = useWorkspace();
  const run = s.workflowRuns.find((r) => r.id === runId);
  const { node: initialNode } = Route.useSearch();
  const [selected, setSelected] = useState(
    initialNode ||
      run?.nodes.find((n) =>
        ["waiting on human", "running", "failed", "over budget"].includes(
          n.status,
        ),
      )?.nodeId ||
      run?.nodes.filter((n) => n.status === "succeeded").at(-1)?.nodeId ||
      "",
  );
  const [heat, setHeat] = useState(false);
  const [owner, setOwner] = useState("");
  const [humanInput, setHumanInput] = useState("");
  const [decision, setDecision] = useState("");
  const [handoffNote, setHandoffNote] = useState("");
  useEffect(() => {
    const node = run?.nodes.find((n) => n.nodeId === selected);
    setHumanInput(node?.humanInput || "");
    setDecision(node?.selectedOptionId || "");
    setOwner("");
    setHandoffNote("");
  }, [selected, runId]);
  if (!run)
    return (
      <PageState
        kind="missing"
        title="Run unavailable"
        description="Workflow runs require mock mode until a backend is connected."
      />
    );
  const d =
    run.test && run.definitionSnapshot
      ? run.definitionSnapshot
      : pinnedDefinition(s.versions, run.workflowId, run.version);
  if (!d)
    return (
      <PageState
        kind="error"
        title="Pinned version missing"
        description="A run must resolve its immutable definition before it can be inspected."
      />
    );
  const latest = Math.max(
    ...s.versions
      .filter((v) => v.workflowId === run.workflowId)
      .map((v) => v.version),
  );
  const n = d.nodes.find((n) => n.id === selected);
  const nr = run.nodes.find((n) => n.nodeId === selected);
  const canOperate =
    s.mock &&
    s.currentUser.role !== "Viewer" &&
    (s.currentUser.role === "Admin" ||
      s.currentUser.teamIds.includes(run.teamId));
  const policy = policies.find((p) => p.id === d.policyId)!;
  const checkpoint: AttentionItem | undefined =
    n?.type === "checkpoint" && nr
      ? {
          id: `${run.id}:${n.id}`,
          title: n.name,
          teamId: run.teamId,
          type:
            n.config.subtype === "approve plan"
              ? "plan"
              : n.config.subtype === "approve deploy"
                ? "deploy"
                : "review",
          routing: {
            ownerId: nr.ownerId,
            eligible: n.config.approvers,
            slaHours: n.config.slaHours,
          },
          policyId: d.policyId,
          approvals: nr.approvals,
          createdAt: run.startedAt,
          origin: run.origin,
          status: nr.status === "waiting on human" ? "waiting" : "approved",
          risk: d.workType === "standard" ? "low" : "high",
          evidence: "See node outputs and shared context",
          viewers: [],
        }
      : undefined;
  const permission = checkpoint
    ? approvalPermission(s.currentUser, checkpoint)
    : "Select a waiting human checkpoint.";
  const reason =
    permission ||
    (n?.type === "checkpoint" && n.config.subtype === "decision" && !decision
      ? "Choose one of the proposed options first."
      : n?.type === "checkpoint" &&
          n.config.subtype === "input" &&
          !humanInput.trim()
        ? "Provide the requested input first."
        : undefined);
  const budgetReached =
    run.status === "over budget" ||
    run.nodes.reduce((sum, node) => sum + node.cost, 0) >= run.budget;
  function update(fn: (r: WorkflowRun) => WorkflowRun, review = false) {
    if (!canOperate && !(review && !permission && s.mock)) return;
    s.setActivities((a) => [
      ...a,
      {
        id: crypto.randomUUID(),
        actorId: s.userId,
        actorKind: "human",
        body: `Updated run ${runId}${selected ? ` at node ${selected}` : ""} locally`,
        at: new Date().toISOString(),
        targetId: runId,
      },
    ]);
    s.setWorkflowRuns((rs) => rs.map((r) => (r.id === runId ? fn(r) : r)));
  }
  function state(status: NodeRunState) {
    if (
      status === "paused" &&
      !["running", "queued", "waiting on human"].includes(run!.status)
    )
      return;
    if (status === "running" && !["paused", "resumable"].includes(run!.status))
      return;
    if (
      status === "canceled" &&
      ["succeeded", "failed", "canceled"].includes(run!.status)
    )
      return;
    update((r) => ({
      ...r,
      status,
      nodes:
        status === "canceled"
          ? r.nodes.map((n) =>
              ["succeeded", "failed", "skipped"].includes(n.status)
                ? n
                : { ...n, status: "canceled" },
            )
          : r.nodes,
    }));
  }
  function nodeState(status: NodeRunState, fromHere = false, review = false) {
    if (review && (!checkpoint || permission)) return;
    if (!review && n?.type === "checkpoint") return;
    if (
      status === "queued" &&
      (!nr || nr.attempt >= nr.maxAttempts || budgetReached)
    )
      return;
    const downstream = new Set<string>();
    const visit = (id: string) => {
      if (downstream.has(id)) return;
      downstream.add(id);
      d!.edges.filter((e) => e.source === id).forEach((e) => visit(e.target));
    };
    if (fromHere) visit(selected);
    update(
      (r) => ({
        ...r,
        status:
          status === "queued"
            ? "queued"
            : status === "failed"
              ? "failed"
              : r.status,
        nodes: r.nodes.map((x) =>
          x.nodeId === selected
            ? {
                ...x,
                status,
                attempt: status === "queued" ? x.attempt + 1 : x.attempt,
                logs: [...x.logs, `${s.currentUser.name}: ${status} locally`],
              }
            : downstream.has(x.nodeId)
              ? {
                  ...x,
                  status: "pending",
                  durationSeconds: 0,
                  cost: 0,
                  approvals: [],
                }
              : x,
        ),
      }),
      review,
    );
  }

  function approve() {
    if (!checkpoint || reason || !nr) return;
    const next = {
      ...checkpoint,
      approvals: [
        ...checkpoint.approvals,
        { memberId: s.userId, at: new Date().toISOString() },
      ],
    };
    const satisfied = approvalSatisfied(
      next,
      {
        ...policy,
        requiredCount: Math.max(
          policy.requiredCount,
          n?.type === "checkpoint" ? n.config.requiredCount : 1,
        ),
      },
      s.members,
    );
    update(
      (r) => ({
        ...r,
        status: satisfied
          ? r.status === "paused"
            ? "paused"
            : "queued"
          : r.status,
        nodes: r.nodes.map((x) =>
          x.nodeId === selected
            ? {
                ...x,
                approvals: next.approvals,
                humanInput,
                selectedOptionId: decision,
                status: satisfied ? "succeeded" : x.status,
              }
            : x,
        ),
      }),
      true,
    );
  }
  return (
    <section>
      <ViewHeader
        title={run.test ? "Test run (mock)" : run.id}
        subtitle={`${d.name} · ${run.definitionSnapshot ? `draft snapshot (base v${run.version})` : `pinned v${run.version}`}`}
        actions={
          <>
            {" "}
            <button
              className="tab-pill"
              disabled={!canOperate}
              onClick={() =>
                state(run.status === "paused" ? "running" : "paused")
              }
            >
              {run.status === "paused" ? "Resume" : "Pause"}
            </button>
            <details>
              <summary className="tab-pill">More</summary>
              <div className="display-menu">
                <button
                  className="tab-pill"
                  disabled={!canOperate}
                  onClick={() => state("canceled")}
                >
                  Cancel
                </button>
                <button
                  className="tab-pill"
                  onClick={() => setHeat((h) => !h)}
                  aria-pressed={heat}
                >
                  Cost heatmap
                </button>
                <Link
                  className="tab-pill"
                  to="/workflow/$workflowId"
                  params={{ workflowId: d.id }}
                >
                  Open definition
                </Link>
              </div>
            </details>
          </>
        }
      />
      <div className="sample-notice">
        Sample run visualization · operator actions update local state only.
      </div>
      {latest > run.version && (
        <p className="row-meta screen-body">
          Workflow changed since this run started.{" "}
          <Link
            to="/workflow/$workflowId"
            params={{ workflowId: d.id }}
            search={{ version: run.version }}
          >
            View pinned v{run.version}
          </Link>
        </p>
      )}
      <div className="list-toolbar gap-2 flex-wrap">
        <OriginBadge origin={run.origin} />
        <span className="row-meta">
          ${run.nodes.reduce((a, n) => a + n.cost, 0).toFixed(2)} / $
          {run.budget} · {run.nodes.reduce((a, n) => a + n.durationSeconds, 0)}s
          · <WorkStatus status={run.status} />
        </span>
      </div>
      <div className={`workflow-layout ${n ? "" : "inspector-closed"}`}>
        <Suspense fallback={<PageLoading />}>
          <Graph
            definition={d}
            run={run}
            heatmap={heat}
            selectedId={selected}
            onSelect={setSelected}
          />
        </Suspense>
        {n && (
          <aside className="workflow-inspector">
            <div className="flex items-center justify-between">
              <h2>{n.name}</h2>
              <button
                className="icon-button"
                aria-label="Close step details"
                onClick={() => setSelected("")}
              >
                ×
              </button>
            </div>
            {nr && (
              <>
                <p>
                  <WorkStatus status={nr.status} /> · {nr.durationSeconds}s · $
                  {nr.cost.toFixed(2)} · attempt {nr.attempt}/{nr.maxAttempts}
                </p>
                <details>
                  <summary className="tab-pill">Step actions</summary>
                  <div className="display-menu">
                    {["retry", "retry from here", "skip"].map((action) => (
                      <button
                        key={action}
                        className="tab-pill"
                        disabled={
                          !canOperate ||
                          n?.type === "checkpoint" ||
                          (action.startsWith("retry") &&
                            (nr.attempt >= nr.maxAttempts || budgetReached))
                        }
                        title={
                          n?.type === "checkpoint"
                            ? "Policy checkpoints cannot be skipped or retried past approval"
                            : budgetReached
                              ? "Workflow budget reached"
                              : nr.attempt >= nr.maxAttempts
                                ? "Retry limit exhausted"
                                : undefined
                        }
                        onClick={() =>
                          nodeState(
                            action === "skip" ? "skipped" : "queued",
                            action === "retry from here",
                          )
                        }
                      >
                        {action}
                      </button>
                    ))}
                  </div>
                </details>
                {checkpoint && (
                  <>
                    <p>
                      Approvals {nr.approvals.length}/
                      {Math.max(
                        policy.requiredCount,
                        n?.type === "checkpoint" ? n.config.requiredCount : 1,
                      )}{" "}
                      · {policy.requiredRoles.join(", ")}
                    </p>
                    {n?.type === "checkpoint" &&
                      n.config.subtype === "decision" && (
                        <div className="workspace-form my-3">
                          {nr.options?.map((option) => (
                            <label key={option.id}>
                              <span>
                                <input
                                  type="radio"
                                  name="run-decision"
                                  disabled={!!permission}
                                  checked={decision === option.id}
                                  onChange={() => setDecision(option.id)}
                                />{" "}
                                {option.label}
                              </span>
                              <small>{option.description}</small>
                            </label>
                          ))}
                          {!nr.options?.length && (
                            <p>No proposed options available yet.</p>
                          )}
                        </div>
                      )}
                    {n?.type === "checkpoint" &&
                      n.config.subtype === "input" && (
                        <label className="workspace-form my-3">
                          Requested input
                          <textarea
                            value={humanInput}
                            disabled={!!permission}
                            onChange={(e) => setHumanInput(e.target.value)}
                          />
                        </label>
                      )}
                    <span title={reason}>
                      <button
                        className="tab-pill"
                        disabled={!!reason}
                        onClick={approve}
                      >
                        Approve
                      </button>
                      <button
                        className="tab-pill"
                        disabled={!!permission}
                        onClick={() => nodeState("failed", false, true)}
                      >
                        Reject
                      </button>
                    </span>
                    <details>
                      <summary>Reassign checkpoint</summary>
                      <div className="workspace-form my-4">
                        <label>
                          Person
                          <select
                            value={owner}
                            disabled={!canOperate}
                            onChange={(e) => setOwner(e.target.value)}
                          >
                            <option value="">Choose person</option>
                            {s.members
                              .filter(
                                (m) =>
                                  m.role !== "Viewer" &&
                                  checkpoint.routing.eligible.some((a) =>
                                    a.kind === "person"
                                      ? a.id === m.id
                                      : a.kind === "team"
                                        ? m.teamIds.includes(a.id)
                                        : m.approverRoles.some(
                                            (r) => r === a.id,
                                          ),
                                  ),
                              )
                              .map((m) => (
                                <option key={m.id} value={m.id}>
                                  {m.name}
                                </option>
                              ))}
                          </select>
                        </label>
                        <label>
                          Handoff context
                          <textarea
                            value={handoffNote}
                            onChange={(e) => setHandoffNote(e.target.value)}
                            placeholder="Explain the handoff…"
                          />
                        </label>
                        <button
                          className="tab-pill"
                          disabled={
                            !canOperate || !owner || !handoffNote.trim()
                          }
                          onClick={() =>
                            update((r) => ({
                              ...r,
                              nodes: r.nodes.map((x) =>
                                x.nodeId === selected
                                  ? {
                                      ...x,
                                      ownerId: owner,
                                      logs: [
                                        ...x.logs,
                                        `${s.currentUser.name} handed off to ${owner}: ${handoffNote}`,
                                      ],
                                    }
                                  : x,
                              ),
                            }))
                          }
                        >
                          Reassign locally
                        </button>
                      </div>
                    </details>
                  </>
                )}
                <details>
                  <summary>Timeline and tool calls</summary>
                  <h3>Step timeline</h3>
                  <RunTimeline
                    steps={(nr.events || []).map((e) => ({
                      time: new Date(e.at).toLocaleTimeString(),
                      title: e.title,
                      detail: `${e.actorId}: ${e.detail}`,
                      status:
                        e.status === "waiting on human"
                          ? "review"
                          : e.status === "succeeded"
                            ? "verified"
                            : e.status === "failed" ||
                                e.status === "over budget"
                              ? "failed"
                              : e.status === "running"
                                ? "running"
                                : "queued",
                    }))}
                  />
                  <h3>Tool calls</h3>
                  {nr.toolCalls.map((t, i) => (
                    <p key={i} className="row-meta">
                      {t.tool}: {t.summary}
                    </p>
                  ))}
                </details>
                <details>
                  <summary>Output and evidence</summary>
                  {nr.artifacts.map((a) => (
                    <p key={a.id}>
                      {a.name}:{" "}
                      {typeof a.value === "object"
                        ? JSON.stringify(a.value, null, 2)
                        : String(a.value)}
                    </p>
                  ))}
                </details>
                <details>
                  <summary>Logs</summary>
                  <LogViewer lines={nr.logs} />
                </details>
              </>
            )}
            <details>
              <summary>Comments</summary>
              <Discussion targetId={runId} />
            </details>
            <details>
              <summary>Shared context</summary>
              <pre className="text-xs whitespace-pre-wrap">
                {JSON.stringify(run.context, null, 2)}
              </pre>
            </details>
          </aside>
        )}
      </div>
    </section>
  );
}
