import { useState } from "react";
import { Link } from "@tanstack/react-router";
import {
  RunStateIcon,
  RunStrip,
  runStateLabels,
} from "@newfront/ui/components/indicators";
import { Button } from "@newfront/ui/components/button";
import { InfoIcon, WarningIcon } from "@newfront/ui/components/icons";
import { startNode, type NodeAttempt, type RunState } from "@newfront/domain";
import { timeAgo } from "@/features/cicd/data";
import { stepSummary } from "./step-kind";
import { WorkflowGraphView } from "./workflow-graph";
import { ViewHeader } from "@/components/view-layout";
import { PageLoading, QueryFailure } from "@/components/page-state";
import { useProductWorkspace } from "@/features/workspace";
import {
  useProductQuery,
  useCommand,
  useConfiguration,
  useIssues,
  useMembers,
} from "@/features/work/data";
import { CommandError } from "@/features/work/shared";
import { client } from "@/utils/orpc";
import type { Run } from "@/utils/orpc";
export function useRun(runId: string) {
  const { workspace } = useProductWorkspace();
  return useProductQuery(["run", runId], (signal) =>
    client.execution.get(
      { organisationId: workspace.organisation.id, runId },
      { signal },
    ),
  );
}
export function RunSummary({ run }: { run: Run }) {
  const query = useRun(run.id),
    configuration = useConfiguration();
  if (query.isPending) return <p className="product-note">Loading workflow…</p>;
  if (query.isError)
    return (
      <p role="alert">
        Could not load workflow.{" "}
        <Button variant="plain" onClick={() => void query.refetch()}>
          Retry
        </Button>
      </p>
    );
  const { version, attempts } = query.data;
  // Start only marks where the run begins; it is not an executed step.
  const steps = version.definition.graph.nodes.filter(
    (n) => n.kind !== "start",
  );
  const attemptState = (nodeId: string) =>
    attempts.filter((a) => a.nodeId === nodeId).at(-1)?.state ?? "pending";
  return (
    <div className="run-summary">
      <div className="inline-controls">
        <RunStateIcon state={run.state} label={false} />
        <strong>{version.definition.name}</strong>
        <span className="product-note">{runStateLabels[run.state]}</span>
        <RunStrip
          segments={steps.map((n) => ({
            state: attemptState(n.id),
            label: n.name,
          }))}
        />
        <Link to="/runs/$runId" params={{ runId: run.id }}>
          View graph
        </Link>
      </div>
      <ol className="run-steps">
        {steps.map((n) => (
          <li
            key={n.id}
            aria-current={run.currentNodeId === n.id ? "step" : undefined}
          >
            {n.name}
          </li>
        ))}
      </ol>
      <p className="product-note">
        {run.origin.kind === "manual"
          ? "Started manually"
          : `Trigger: ${configuration.data?.items.find((v) => v.id === (run.origin.kind === "trigger" ? run.origin.triggerId : ""))?.definition.name ?? "Deleted trigger"}`}{" "}
        · Version {version.number}
      </p>
    </div>
  );
}
const cancelable: RunState[] = ["pending", "running", "waiting_on_human"];
const settled: RunState[] = ["succeeded", "failed", "canceled", "skipped"];

export function formatDuration(seconds: number) {
  if (seconds < 1) return "<1s";
  if (seconds < 60) return `${Math.round(seconds)}s`;
  if (seconds < 3600)
    return `${Math.floor(seconds / 60)}m ${Math.round(seconds % 60)}s`;
  return `${Math.floor(seconds / 3600)}h ${Math.round((seconds % 3600) / 60)}m`;
}
const attemptSeconds = (a: NodeAttempt) =>
  a.startedAt && a.finishedAt
    ? (a.finishedAt.getTime() - a.startedAt.getTime()) / 1000
    : null;
const stamp = (d: Date) =>
  d.toLocaleString(undefined, {
    month: "short",
    day: "numeric",
    hour: "numeric",
    minute: "2-digit",
  });

export function RunPage({ id }: { id: string }) {
  const query = useRun(id),
    command = useCommand(),
    configuration = useConfiguration(),
    issues = useIssues(),
    members = useMembers(),
    { workspace } = useProductWorkspace(),
    [unavailable, setUnavailable] = useState(false),
    [selected, setSelected] = useState("");
  if (query.isPending) return <PageLoading label="Loading run" />;
  if (query.isError)
    return (
      <QueryFailure error={query.error} onRetry={() => void query.refetch()} />
    );
  const { run, version, attempts, checkpoints } = query.data;
  const nodes = version.definition.graph.nodes;
  const latest = new Map<string, NodeAttempt>();
  for (const a of attempts) latest.set(a.nodeId, a);
  const states = new Map<string, RunState>(
    nodes.map((n) => [n.id, latest.get(n.id)?.state ?? "pending"]),
  );
  const waiting = checkpoints.filter((c) => !c.decision);
  const issue = issues.data?.items.find((v) => v.id === run.issueId);
  const trigger =
    run.origin.kind === "trigger"
      ? configuration.data?.items.find(
          (v) => run.origin.kind === "trigger" && v.id === run.origin.triggerId,
        )
      : null;
  const actor =
    run.origin.kind === "manual"
      ? members.data?.find(
          (m) =>
            run.origin.kind === "manual" && m.userId === run.origin.actorId,
        )
      : null;
  const cost = attempts.reduce((sum, a) => sum + (a.usage?.costUsd ?? 0), 0);
  const elapsed = settled.includes(run.state)
    ? (run.updatedAt.getTime() - run.createdAt.getTime()) / 1000
    : null;
  return (
    <section>
      <ViewHeader
        breadcrumb={
          <Link
            to="/workflows/$workflowId"
            params={{ workflowId: run.workflowId }}
          >
            {version.definition.name}
          </Link>
        }
        title={`Run ${run.id.slice(0, 8)}`}
        subtitle={timeAgo(run.createdAt)}
        actions={
          workspace.role !== "viewer" &&
          cancelable.includes(run.state) && (
            <Button
              variant="secondary"
              size="sm"
              disabled={command.pending}
              onClick={() =>
                void command.run(`cancel:${run.id}`, async () => {
                  const result = await client.execution.cancel({
                    organisationId: workspace.organisation.id,
                    runId: run.id,
                  });
                  setUnavailable(result.kind === "unavailable");
                  return result;
                })
              }
            >
              Cancel run
            </Button>
          )
        }
      />
      <div className="run-layout">
        <div className="run-main">
          <div>
            <div className="run-title">
              <RunStateIcon state={run.state} size={20} label={false} />
              <h2>{version.definition.name}</h2>
            </div>
            <p className="run-state-label">{runStateLabels[run.state]}</p>
          </div>
          <CommandError error={command.error} />
          {unavailable && (
            <div className="run-callout" role="status">
              <InfoIcon size={16} />
              <div className="run-callout-body">
                <strong>Execution is unavailable</strong>
                <p>The run was not changed.</p>
              </div>
            </div>
          )}
          {run.failureReason && (
            <div className="run-callout" data-tone="failed" role="alert">
              <WarningIcon size={16} />
              <div className="run-callout-body">
                <strong>Run failed</strong>
                <p>{run.failureReason}</p>
              </div>
            </div>
          )}
          {waiting.map((c) => (
            <div className="run-callout" data-tone="review" key={c.id}>
              <RunStateIcon state="waiting_on_human" label={false} />
              <div className="run-callout-body">
                <strong>Waiting for review</strong>
                <p>{c.prompt}</p>
              </div>
              <Link
                to="/attention"
                className="ui-button ui-button-secondary ui-button-sm"
              >
                Open
              </Link>
            </div>
          ))}
          <section className="run-section">
            <h3>
              Steps
              <span>
                {attempts.filter((a) => settled.includes(a.state)).length} of{" "}
                {nodes.length} done
              </span>
            </h3>
            <ol className="run-timeline">
              {nodes.map((n) => {
                const attempt = latest.get(n.id);
                const state = states.get(n.id)!;
                const open = selected === n.id;
                const seconds = attempt ? attemptSeconds(attempt) : null;
                return (
                  <li key={n.id} className="run-attempt">
                    <Button
                      variant="plain"
                      className="run-attempt-row"
                      aria-expanded={open}
                      disabled={!attempt || state === "pending"}
                      data-state={state}
                      onClick={() => setSelected(open ? "" : n.id)}
                    >
                      <RunStateIcon state={state} size={16} />
                      <span className="run-attempt-name">
                        <strong>{n.name}</strong>
                        <small>{stepSummary(n)}</small>
                      </span>
                      <span className="run-attempt-meta">
                        {seconds !== null
                          ? formatDuration(seconds)
                          : attempt?.startedAt
                            ? `Started ${timeAgo(attempt.startedAt)}`
                            : ""}
                      </span>
                    </Button>
                    {open && attempt && (
                      <div className="run-attempt-detail">
                        {attempt.failureReason && (
                          <p role="alert">{attempt.failureReason}</p>
                        )}
                        <dl>
                          {attempt.startedAt && (
                            <>
                              <dt>Started</dt>
                              <dd>{stamp(attempt.startedAt)}</dd>
                            </>
                          )}
                          {attempt.usage && (
                            <>
                              <dt>Usage</dt>
                              <dd>
                                {attempt.usage.inputTokens.toLocaleString()} in
                                · {attempt.usage.outputTokens.toLocaleString()}{" "}
                                out · ${attempt.usage.costUsd.toFixed(2)}
                              </dd>
                            </>
                          )}
                          {attempt.outputs &&
                            Object.entries(attempt.outputs).map(([k, v]) => (
                              <div key={k} style={{ display: "contents" }}>
                                <dt>{k}</dt>
                                <dd>
                                  {typeof v === "object" ? (
                                    <pre className="wf-json-value">
                                      {JSON.stringify(v, null, 2)}
                                    </pre>
                                  ) : (
                                    String(v)
                                  )}
                                </dd>
                              </div>
                            ))}
                        </dl>
                      </div>
                    )}
                  </li>
                );
              })}
            </ol>
          </section>
          <section className="run-section">
            <h3>Graph</h3>
            <WorkflowGraphView
              graph={version.definition.graph}
              selected={
                selected ||
                run.currentNodeId ||
                startNode(version.definition.graph)?.id ||
                ""
              }
              onSelect={setSelected}
              states={states}
            />
          </section>
        </div>
        <aside className="run-properties" aria-label="Run properties">
          <h2>Properties</h2>
          <dl>
            <div className="run-property">
              <dt>Status</dt>
              <dd>
                <RunStateIcon state={run.state} label={false} />
                <span>{runStateLabels[run.state]}</span>
              </dd>
            </div>
            <div className="run-property">
              <dt>Workflow</dt>
              <dd>
                <Link
                  to="/workflows/$workflowId"
                  params={{ workflowId: run.workflowId }}
                >
                  {version.definition.name}
                </Link>
              </dd>
            </div>
            <div className="run-property">
              <dt>Version</dt>
              <dd>
                <span>v{version.number}</span>
              </dd>
            </div>
            <div className="run-property">
              <dt>Issue</dt>
              <dd>
                <Link to="/issue/$issueId" params={{ issueId: run.issueId }}>
                  {issue?.title ?? "Open issue"}
                </Link>
              </dd>
            </div>
            <div className="run-property">
              <dt>Origin</dt>
              <dd>
                <span>
                  {run.origin.kind === "manual"
                    ? `Manual${actor ? ` · ${actor.name}` : ""}`
                    : `Trigger · ${trigger?.definition.name ?? "Deleted trigger"}`}
                </span>
              </dd>
            </div>
            <div className="run-property">
              <dt>Started</dt>
              <dd>
                <span title={run.createdAt.toLocaleString()}>
                  {stamp(run.createdAt)}
                </span>
              </dd>
            </div>
            <div className="run-property">
              <dt>Duration</dt>
              <dd>
                <span>
                  {elapsed !== null ? formatDuration(elapsed) : "In progress"}
                </span>
              </dd>
            </div>
            {cost > 0 && (
              <div className="run-property">
                <dt>Cost</dt>
                <dd>
                  <span>${cost.toFixed(2)}</span>
                </dd>
              </div>
            )}
          </dl>
        </aside>
      </div>
    </section>
  );
}
