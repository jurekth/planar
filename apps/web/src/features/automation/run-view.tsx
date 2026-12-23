import { useState } from "react";
import { Link } from "@tanstack/react-router";
import {
  RunStateIcon,
  RunStrip,
  runStateLabels,
} from "@newfront/ui/components/indicators";
import { Button } from "@newfront/ui/components/button";
import { InfoIcon, WarningIcon } from "@newfront/ui/components/icons";
import {
  startNode,
  type NodeAttempt,
  type RunState,
  type WorkflowValues,
  type WorkflowCheckpoint,
} from "@newfront/domain";
import { Badge } from "@newfront/ui/components/badge";
import { Textarea } from "@newfront/ui/components/textarea";
import { CheckpointReview, isOpenCheckpoint } from "./checkpoint-review";
import { ValueView } from "./value-view";
import { emptyWorkflowValue } from "./workflow-value-field";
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
const live: RunState[] = ["pending", "running", "waiting_on_human"];
/** A run's detail; refreshes while it is still executing. */
export function useRun(runId: string) {
  const { workspace } = useProductWorkspace();
  return useProductQuery(
    ["run", runId],
    (signal) =>
      client.execution.get(
        { organisationId: workspace.organisation.id, runId },
        { signal },
      ),
    {
      refetchInterval: (data) =>
        data && live.includes(data.run.state) ? 1500 : false,
    },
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

type RunDetail = NonNullable<ReturnType<typeof useRun>["data"]>;
type Attempt = RunDetail["attempts"][number];

export function RunPage({ id }: { id: string }) {
  const query = useRun(id),
    command = useCommand(),
    configuration = useConfiguration(),
    issues = useIssues(),
    members = useMembers(),
    { workspace } = useProductWorkspace(),
    [unavailable, setUnavailable] = useState<string | null>(null),
    [selected, setSelected] = useState("");
  if (query.isPending) return <PageLoading label="Loading run" />;
  if (query.isError)
    return (
      <QueryFailure error={query.error} onRetry={() => void query.refetch()} />
    );
  const { run, version, attempts, checkpoints, receipts, log, scriptedTasks } =
    query.data;
  const nodes = version.definition.graph.nodes;
  const nodeName = (nodeId: string) =>
    nodes.find((n) => n.id === nodeId)?.name ?? "Removed step";
  const latest = new Map<string, Attempt>();
  for (const a of attempts) latest.set(a.nodeId, a);
  const open = checkpoints.filter(isOpenCheckpoint);
  const states = new Map<string, RunState>(
    nodes.map((n) => [
      n.id,
      n.kind === "start"
        ? run.state === "pending"
          ? "pending"
          : "succeeded"
        : n.kind === "checkpoint"
          ? checkpointState(checkpoints.findLast((c) => c.nodeId === n.id))
          : (latest.get(n.id)?.state ?? "pending"),
    ]),
  );
  // Attempts and settled checkpoints in the order they happened.
  const timeline = [
    ...attempts.map((attempt) => ({
      kind: "attempt" as const,
      at: attempt.startedAt?.getTime() ?? Infinity,
      attempt,
    })),
    ...checkpoints
      .filter((c) => !isOpenCheckpoint(c))
      .map((checkpoint) => ({
        kind: "checkpoint" as const,
        at: checkpoint.createdAt.getTime(),
        checkpoint,
      })),
  ].sort((x, y) => x.at - y.at);
  const simulated = attempts.some((a) => a.simulated);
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
  const elapsed = settled.includes(run.state)
    ? (run.updatedAt.getTime() - run.createdAt.getTime()) / 1000
    : null;
  // How many times each step ran, to label repeated activations.
  const runs = new Map<string, number>();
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
          <>
            {query.data.temporalUrl && (
              <a
                className="ui-button ui-button-ghost ui-button-sm"
                href={query.data.temporalUrl}
                target="_blank"
                rel="noreferrer"
              >
                Temporal
              </a>
            )}
            {workspace.role !== "viewer" && cancelable.includes(run.state) && (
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
                    setUnavailable(
                      result.kind === "unavailable"
                        ? unavailableText(result.reason)
                        : null,
                    );
                    return result;
                  })
                }
              >
                Cancel run
              </Button>
            )}
          </>
        }
      />
      <div className="run-layout">
        <div className="run-main">
          <div>
            <div className="run-title">
              <RunStateIcon state={run.state} size={20} label={false} />
              <h2>{version.definition.name}</h2>
              {simulated && <SimulatedBadge />}
            </div>
            <p className="run-state-label">
              {runStateLabels[run.state]}
              {run.blockReason ? ` · ${run.blockReason}` : ""}
            </p>
          </div>
          <CommandError error={command.error} />
          {unavailable && (
            <div className="run-callout" role="status">
              <InfoIcon size={16} />
              <div className="run-callout-body">
                <strong>The run was not changed</strong>
                <p>{unavailable}</p>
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
          {open.map((c) => (
            <div className="run-callout" data-tone="review" key={c.id}>
              <RunStateIcon state="waiting_on_human" label={false} />
              <div className="run-callout-body">
                <strong>{nodeName(c.nodeId)}</strong>
                <CheckpointReview checkpoint={c} />
              </div>
            </div>
          ))}
          {scriptedTasks.map((task) => (
            <ScriptedTask
              key={task.idempotencyKey}
              task={task}
              step={nodeName(task.nodeId)}
            />
          ))}
          <section className="run-section">
            <h3>
              Steps
              <span>
                {attempts.length}{" "}
                {attempts.length === 1 ? "attempt" : "attempts"}
              </span>
            </h3>
            {timeline.length ? (
              <ol className="run-timeline">
                {timeline.map((item) => {
                  if (item.kind === "checkpoint")
                    return (
                      <CheckpointEvent
                        key={item.checkpoint.id}
                        checkpoint={item.checkpoint}
                        step={nodeName(item.checkpoint.nodeId)}
                        decider={
                          members.data?.find(
                            (m) => m.userId === item.checkpoint.decidedBy,
                          )?.name ?? null
                        }
                      />
                    );
                  const a = item.attempt;
                  const node = nodes.find((n) => n.id === a.nodeId);
                  const count = (runs.get(a.nodeId) ?? 0) + 1;
                  runs.set(a.nodeId, count);
                  const expanded = selected === a.id;
                  const seconds = attemptSeconds(a);
                  const attemptReceipts = receipts.filter(
                    (r) =>
                      r.idempotencyKey === a.idempotencyKey ||
                      r.idempotencyKey.startsWith(`${a.idempotencyKey}/`),
                  );
                  // Action outcomes already show as the attempt state and its receipt.
                  const entries = log.filter(
                    (l) => l.attemptId === a.id && l.kind !== "action",
                  );
                  return (
                    <li key={a.id} className="run-attempt">
                      <Button
                        variant="plain"
                        className="run-attempt-row"
                        aria-expanded={expanded}
                        data-state={a.state}
                        onClick={() => setSelected(expanded ? "" : a.id)}
                      >
                        <RunStateIcon state={a.state} size={16} />
                        <span className="run-attempt-name">
                          <strong>
                            {node?.name ?? "Removed step"}
                            {count > 1 ? ` · run ${count}` : ""}
                          </strong>
                          <small>
                            {node ? stepSummary(node) : ""}
                            {a.attempt > 1 ? ` · attempt ${a.attempt}` : ""}
                            {a.simulated ? " · simulated" : ""}
                          </small>
                        </span>
                        <span className="run-attempt-meta">
                          {seconds !== null
                            ? formatDuration(seconds)
                            : a.startedAt
                              ? `Started ${timeAgo(a.startedAt)}`
                              : ""}
                        </span>
                      </Button>
                      {expanded && (
                        <div className="run-attempt-detail">
                          {a.failureReason && (
                            <p role="alert">{a.failureReason}</p>
                          )}
                          <dl>
                            {a.startedAt && (
                              <>
                                <dt>Started</dt>
                                <dd>{stamp(a.startedAt)}</dd>
                              </>
                            )}
                            {a.usage && (
                              <>
                                <dt>Usage</dt>
                                <dd>
                                  {a.usage.inputTokens.toLocaleString()} in ·{" "}
                                  {a.usage.outputTokens.toLocaleString()} out ·
                                  ${a.usage.costUsd.toFixed(2)}
                                </dd>
                              </>
                            )}
                            <Values title="Input" values={a.inputs} />
                            <Values title="Output" values={a.outputs ?? {}} />
                            {attemptReceipts.map((r) => (
                              <div
                                key={r.idempotencyKey}
                                style={{ display: "contents" }}
                              >
                                <dt>Effect</dt>
                                <dd>
                                  {r.kind.replaceAll("_", " ")} · {r.status}
                                  {r.simulated ? " · simulated" : ""}
                                </dd>
                              </div>
                            ))}
                            {entries.map((l) => (
                              <div key={l.seq} style={{ display: "contents" }}>
                                <dt>{logLabel(l.kind)}</dt>
                                <dd>{logText(l.payload)}</dd>
                              </div>
                            ))}
                          </dl>
                        </div>
                      )}
                    </li>
                  );
                })}
              </ol>
            ) : (
              <p className="product-note">
                {run.state === "pending" ? "Starting…" : "No steps ran."}
              </p>
            )}
          </section>
          {run.result && Object.keys(run.result).length > 0 && (
            <section className="run-section">
              <h3>Result</h3>
              <dl className="checkpoint-values">
                {Object.entries(run.result).map(([name, value]) => (
                  <div key={name}>
                    <dt>{name}</dt>
                    <dd>
                      <ValueView value={value} />
                    </dd>
                  </div>
                ))}
              </dl>
            </section>
          )}
          <section className="run-section">
            <h3>Graph</h3>
            <WorkflowGraphView
              graph={version.definition.graph}
              selected={
                latest.get(selected)?.nodeId ??
                attempts.find((a) => a.id === selected)?.nodeId ??
                run.currentNodeId ??
                startNode(version.definition.graph)?.id ??
                ""
              }
              onSelect={(nodeId) => setSelected(latest.get(nodeId)?.id ?? "")}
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
                {run.issueId ? (
                  <Link to="/issue/$issueId" params={{ issueId: run.issueId }}>
                    {issue?.title ?? "Open issue"}
                  </Link>
                ) : (
                  <span className="product-note">None</span>
                )}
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
            {run.spendUsd > 0 && (
              <div className="run-property">
                <dt>Cost</dt>
                <dd>
                  <span>${run.spendUsd.toFixed(2)}</span>
                </dd>
              </div>
            )}
            {query.data.execution.kind === "available" && (
              <div className="run-property">
                <dt>Agents</dt>
                <dd>
                  <span>
                    {query.data.execution.agentRuntime.startsWith("scripted")
                      ? "Scripted (simulated)"
                      : query.data.execution.agentRuntime}
                  </span>
                </dd>
              </div>
            )}
          </dl>
        </aside>
      </div>
    </section>
  );
}

const decisionText: Record<string, string> = {
  approved: "Approved",
  changes_requested: "Changes requested",
  rejected: "Rejected",
  input: "Answered",
};
function checkpointState(c: WorkflowCheckpoint | undefined): RunState {
  if (!c) return "pending";
  if (c.decision) return c.decision === "rejected" ? "failed" : "succeeded";
  if (c.invalidatedAt) return "skipped";
  if (c.closedAt) return "canceled";
  return "waiting_on_human";
}
/** A settled checkpoint in the timeline: who decided what, on which content. */
function CheckpointEvent({
  checkpoint: c,
  step,
  decider,
}: {
  checkpoint: WorkflowCheckpoint;
  step: string;
  decider: string | null;
}) {
  const [expanded, setExpanded] = useState(false);
  const summary = c.decision
    ? `${decisionText[c.decision]}${decider ? ` by ${decider}` : ""}`
    : c.invalidatedAt
      ? "Reopened: the reviewed content changed"
      : "Closed without a decision";
  return (
    <li className="run-attempt">
      <Button
        variant="plain"
        className="run-attempt-row"
        aria-expanded={expanded}
        data-state={checkpointState(c)}
        onClick={() => setExpanded(!expanded)}
      >
        <RunStateIcon state={checkpointState(c)} size={16} />
        <span className="run-attempt-name">
          <strong>{step}</strong>
          <small>
            Checkpoint · {c.kind.replaceAll("_", " ")} · {summary}
          </small>
        </span>
        <span className="run-attempt-meta">
          {c.decidedAt ? timeAgo(c.decidedAt) : ""}
        </span>
      </Button>
      {expanded && (
        <div className="run-attempt-detail">
          <dl>
            {c.decisionBody && (
              <>
                <dt>Response</dt>
                <dd className="preserve-lines">{c.decisionBody}</dd>
              </>
            )}
            <Values title="Reviewed" values={c.guarded} />
            <dt>Revision</dt>
            <dd>
              <code className="value-ref">{c.resultRevision.slice(0, 19)}</code>
            </dd>
          </dl>
        </div>
      )}
    </li>
  );
}
function unavailableText(reason: "execution_disabled" | "worker_unreachable") {
  return reason === "worker_unreachable"
    ? "No execution worker is running."
    : "Execution is turned off.";
}
/** Marks results from simulated adapters; never real agent work or a real effect. */
export function SimulatedBadge() {
  return (
    <Badge variant="secondary" title="Produced by a simulated adapter">
      Simulated
    </Badge>
  );
}
function Values({ title, values }: { title: string; values: WorkflowValues }) {
  return Object.entries(values).map(([name, value]) => (
    <div key={`${title}:${name}`} style={{ display: "contents" }}>
      <dt>
        {title} · {name}
      </dt>
      <dd>
        <ValueView value={value} />
      </dd>
    </div>
  ));
}
const logLabel = (kind: string) =>
  ({
    "agent.started": "Agent started",
    "agent.finished": "Agent finished",
    action: "Action",
    notify: "Notification",
    webhook: "Webhook",
  })[kind] ?? kind;
function logText(payload: Record<string, unknown>) {
  if (typeof payload["body"] === "string")
    return `${payload["body"]}${payload["simulated"] ? " (simulated, not sent)" : ""}`;
  if (typeof payload["url"] === "string")
    return `${payload["url"]}${payload["simulated"] ? " (simulated, not sent)" : ""}`;
  const parts = [
    payload["agent"],
    payload["outcome"],
    payload["reason"],
    payload["simulated"] ? "simulated" : null,
  ].filter((v): v is string => typeof v === "string" && v.length > 0);
  return parts.join(" · ") || "—";
}

/**
 * Development only: a manual scripted-agent attempt waits here until a
 * developer submits its result, which goes through the normal output
 * validation before the run continues.
 */
function ScriptedTask({
  task,
  step,
}: {
  task: RunDetail["scriptedTasks"][number];
  step: string;
}) {
  const { workspace } = useProductWorkspace(),
    command = useCommand();
  const [text, setText] = useState(() =>
    JSON.stringify(
      Object.fromEntries(
        task.outputSchema.map((o) => [o.name, emptyWorkflowValue(o.type)]),
      ),
      null,
      2,
    ),
  );
  const [problems, setProblems] = useState<string[]>([]);
  const submit = (outcome: "success" | "failure") =>
    command.run(
      `scripted:${task.idempotencyKey}:${outcome}:${text}`,
      async () => {
        let outputs: WorkflowValues = {};
        if (outcome === "success")
          try {
            outputs = JSON.parse(text) as WorkflowValues;
          } catch {
            setProblems(["Outputs must be valid JSON"]);
            return;
          }
        const result = await client.execution.submitScriptedResult({
          organisationId: workspace.organisation.id,
          idempotencyKey: task.idempotencyKey,
          outcome,
          outputs,
        });
        setProblems(
          result.kind === "invalid"
            ? result.problems
            : result.kind === "unavailable"
              ? [unavailableText(result.reason)]
              : [],
        );
        return result;
      },
    );
  return (
    <div className="run-callout scripted-task">
      <InfoIcon size={16} />
      <div className="run-callout-body">
        <strong>
          {step} <SimulatedBadge />
        </strong>
        <p>Development only. Submit this scripted agent's result.</p>
        <Textarea
          aria-label="Scripted outputs"
          className="scripted-task-json"
          rows={Math.min(12, text.split("\n").length + 1)}
          value={text}
          onChange={(e) => setText(e.target.value)}
        />
        {problems.map((p) => (
          <p key={p} role="alert" className="form-error">
            {p}
          </p>
        ))}
        <div className="inline-controls">
          <Button
            size="sm"
            disabled={command.pending}
            onClick={() => void submit("success")}
          >
            Submit outputs
          </Button>
          <Button
            size="sm"
            variant="secondary"
            disabled={command.pending}
            onClick={() => void submit("failure")}
          >
            Fail attempt
          </Button>
        </div>
        <CommandError error={command.error} />
      </div>
    </div>
  );
}
