import { Disclosure } from "@newfront/ui/components/primitives";
import { useState } from "react";
import { Link } from "@tanstack/react-router";
import { Button } from "@newfront/ui/components/button";
import { ViewHeader } from "@/components/view-layout";
import { PageLoading, QueryFailure } from "@/components/page-state";
import { useProductWorkspace } from "@/features/workspace";
import {
  useProductQuery,
  useCommand,
  useConfiguration,
} from "@/features/work/data";
import { CommandError } from "@/features/work/shared";
import { client } from "@/utils/orpc";
import type { Run } from "@/utils/orpc";
import { WorkflowGraphView } from "./workflow-editor";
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
  const { version } = query.data;
  return (
    <div className="run-summary">
      <div className="inline-controls">
        <strong>{version.definition.name}</strong>
        <span className="product-note">{run.state.replaceAll("_", " ")}</span>
        <Link to="/runs/$runId" params={{ runId: run.id }}>
          View graph
        </Link>
      </div>
      <ol className="run-steps">
        {version.definition.graph.nodes.map((n) => (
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
export function RunPage({ id }: { id: string }) {
  const query = useRun(id),
    command = useCommand(),
    { workspace } = useProductWorkspace(),
    [message, setMessage] = useState(""),
    [selected, setSelected] = useState("");
  if (query.isPending) return <PageLoading label="Loading run" />;
  if (query.isError)
    return (
      <QueryFailure error={query.error} onRetry={() => void query.refetch()} />
    );
  const { run, version, attempts } = query.data;
  return (
    <section>
      <ViewHeader
        title={version.definition.name}
        subtitle={`Version ${version.number} · ${run.state.replaceAll("_", " ")}`}
        actions={
          <>
            <Link
              to="/issue/$issueId"
              params={{ issueId: run.issueId }}
              className="tab-pill"
            >
              Open issue
            </Link>
            {workspace.role !== "viewer" &&
              ["pending", "running", "waiting_on_human"].includes(
                run.state,
              ) && (
                <Button
                  variant="outline"
                  disabled={command.pending}
                  onClick={() =>
                    void command.run(`cancel:${run.id}`, async () => {
                      const result = await client.execution.cancel({
                        organisationId: workspace.organisation.id,
                        runId: run.id,
                      });
                      setMessage("Workflow cancellation is unavailable.");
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
      <div className="product-content">
        <CommandError error={command.error} />
        {message && <p role="status">{message}</p>}
        {run.failureReason && (
          <p role="alert" className="form-error">
            {run.failureReason}
          </p>
        )}
        <WorkflowGraphView
          graph={version.definition.graph}
          selected={
            selected || run.currentNodeId || version.definition.graph.entryId
          }
          onSelect={setSelected}
        />
        <section>
          <h2>Step attempts</h2>
          {attempts.map((attempt) => (
            <article className="automation-row" key={attempt.id}>
              <strong>
                {version.definition.graph.nodes.find(
                  (n) => n.id === attempt.nodeId,
                )?.name ?? "Step"}
              </strong>
              <span>
                Attempt {attempt.attempt} · {attempt.state.replaceAll("_", " ")}
              </span>
              {attempt.failureReason && (
                <p role="alert">{attempt.failureReason}</p>
              )}
              {attempt.outputs && (
                <Disclosure title={<>Outputs</>}>
                  <pre>{JSON.stringify(attempt.outputs, null, 2)}</pre>
                </Disclosure>
              )}
            </article>
          ))}
          {!attempts.length && <p className="product-note">No step attempts</p>}
        </section>
      </div>
    </section>
  );
}
