import { EmptyState } from "@newfront/ui/components/presentation";
import { CheckCheck } from "lucide-react";
import { useRun } from "@/features/automation/run-view";
import { useState } from "react";
import { Link } from "@tanstack/react-router";
import { Button } from "@newfront/ui/components/button";
import { Textarea } from "@newfront/ui/components/textarea";
import { Dialog } from "@newfront/ui/components/dialog";
import { ViewHeader, GroupHeading } from "@/components/view-layout";
import { PageLoading, QueryFailure } from "@/components/page-state";
import { useOverview, useCommand } from "./data";
import { useProductWorkspace } from "@/features/workspace";
import { CommandError } from "./shared";
import { client } from "@/utils/orpc";
export function AttentionPage() {
  const query = useOverview(),
    command = useCommand(),
    { workspace } = useProductWorkspace();
  const [selected, setSelected] = useState(""),
    [body, setBody] = useState(""),
    [message, setMessage] = useState("");
  if (query.isPending) return <PageLoading label="Loading attention" />;
  if (query.isError)
    return (
      <QueryFailure error={query.error} onRetry={() => void query.refetch()} />
    );
  const groups = [
    { kind: "decision", label: "Needs decision" },
    { kind: "plan_approval", label: "Plan approval" },
    { kind: "review", label: "Review" },
    { kind: "input", label: "Input" },
  ];
  const checkpoints = query.data.checkpoints.filter((c) => !c.decision),
    failed = query.data.runs.filter(
      (r) => r.state === "failed" || r.failureReason,
    ),
    checkpoint = checkpoints.find((c) => c.id === selected);
  return (
    <section>
      <ViewHeader title="Attention" />
      {groups.map((group) => {
        const rows = checkpoints.filter((c) => c.kind === group.kind);
        return rows.length ? (
          <div key={group.kind}>
            <GroupHeading title={group.label} count={rows.length} />
            {rows.map((c) => (
              <CheckpointRow
                key={c.id}
                checkpoint={c}
                label={group.label}
                onClick={() => setSelected(c.id)}
              />
            ))}
          </div>
        ) : null;
      })}
      {failed.length > 0 && (
        <>
          <GroupHeading title="Failed / blocked" count={failed.length} />
          {failed.map((r) => (
            <Link
              className="automation-row"
              key={r.id}
              to="/issue/$issueId"
              params={{ issueId: r.issueId }}
            >
              <strong>{r.state}</strong>
              <span>{r.failureReason}</span>
            </Link>
          ))}
        </>
      )}
      {!checkpoints.length && !failed.length && (
        <EmptyState
          icon={<CheckCheck size={28} />}
          title="Nothing needs your attention"
        />
      )}
      {checkpoint && (
        <Dialog
          title={
            groups.find((g) => g.kind === checkpoint.kind)?.label ??
            "Checkpoint"
          }
          onClose={() => {
            setSelected("");
            setMessage("");
          }}
          className="product-dialog"
        >
          <div className="product-form">
            <p className="preserve-lines">{checkpoint.prompt}</p>
            <p>
              Result revision: <code>{checkpoint.resultRevision}</code>
            </p>
            {checkpoint.changeSet.map((change) => (
              <div key={change.repoId} className="review-revision">
                <strong>
                  {query.data.repositories.find((v) => v.id === change.repoId)
                    ?.name ?? change.repoId}
                </strong>
                <span>
                  Base <code>{change.baseRevision}</code>
                </span>
                <span>
                  Candidate <code>{change.revision}</code>
                </span>
              </div>
            ))}
            {checkpoint.kind === "review" && (
              <p className="product-note">
                Review the immutable result and repository revisions before
                approving.
              </p>
            )}
            <label>
              {checkpoint.kind === "input"
                ? "Your input"
                : checkpoint.kind === "plan_approval"
                  ? "Plan feedback"
                  : checkpoint.kind === "review"
                    ? "Review feedback"
                    : "Decision notes"}
              <Textarea
                aria-label="Checkpoint response"
                value={body}
                onChange={(e) => setBody(e.target.value)}
                rows={5}
              />
            </label>
            <div className="inline-controls">
              {(checkpoint.kind === "input"
                ? ["input"]
                : ["approved", "changes_requested", "rejected"]
              ).map((decision) => (
                <Button
                  key={decision}
                  variant={
                    decision === "approved" || decision === "input"
                      ? "default"
                      : "outline"
                  }
                  disabled={
                    workspace.role === "viewer" ||
                    command.pending ||
                    (decision === "input" && !body.trim())
                  }
                  onClick={() =>
                    void command.run(
                      `${checkpoint.id}:${decision}:${body}`,
                      async () => {
                        const result =
                          await client.execution.continueCheckpoint({
                            organisationId: workspace.organisation.id,
                            checkpointId: checkpoint.id,
                            resultRevision: checkpoint.resultRevision,
                            decision: decision as
                              | "approved"
                              | "changes_requested"
                              | "rejected"
                              | "input",
                            body,
                          });
                        setMessage("Workflow continuation is unavailable.");
                        return result;
                      },
                    )
                  }
                >
                  {decision === "input"
                    ? "Submit input"
                    : decision === "approved"
                      ? "Approve"
                      : decision === "changes_requested"
                        ? "Request changes"
                        : "Reject"}
                </Button>
              ))}
            </div>
            <CommandError error={command.error} />
            {message && <p role="status">{message}</p>}
          </div>
        </Dialog>
      )}
    </section>
  );
}

function CheckpointRow({
  checkpoint,
  label,
  onClick,
}: {
  checkpoint: { runId: string; nodeId: string };
  label: string;
  onClick: () => void;
}) {
  const query = useRun(checkpoint.runId);
  return (
    <Button
      variant="plain"
      className="automation-row attention-row"
      onClick={onClick}
    >
      <span>{label}</span>
      <span>
        {query.data?.version.definition.name ??
          (query.isError ? "Workflow unavailable" : "Loading workflow…")}
      </span>
      <small>
        {query.data?.version.definition.graph.nodes.find(
          (n) => n.id === checkpoint.nodeId,
        )?.name ?? "Step unavailable"}
      </small>
    </Button>
  );
}
