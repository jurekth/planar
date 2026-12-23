import { useState } from "react";
import { useQueryClient } from "@tanstack/react-query";
import { Button } from "@newfront/ui/components/button";
import { Textarea } from "@newfront/ui/components/textarea";
import type { CheckpointDecision, WorkflowCheckpoint } from "@newfront/domain";
import { useProductWorkspace } from "@/features/workspace";
import { useCommand } from "@/features/work/data";
import { CommandError } from "@/features/work/shared";
import { client } from "@/utils/orpc";
import { ValueView } from "./value-view";

/** An open checkpoint has no decision and was neither invalidated nor closed by the run ending. */
export const isOpenCheckpoint = (c: WorkflowCheckpoint) =>
  !c.decision && !c.invalidatedAt && !c.closedAt;

const responseLabel: Record<WorkflowCheckpoint["kind"], string> = {
  input: "Your input",
  plan_approval: "Plan feedback",
  review: "Review feedback",
  decision: "Decision notes",
};
const decisionLabel: Record<CheckpointDecision, string> = {
  approved: "Approve",
  changes_requested: "Request changes",
  rejected: "Reject",
  input: "Send",
};

/**
 * Decide a checkpoint on exactly the content it shows. The decision carries
 * the content revision, so a changed result is refused instead of approved.
 */
export function CheckpointReview({
  checkpoint,
  onDecided,
}: {
  checkpoint: WorkflowCheckpoint;
  onDecided?: () => void;
}) {
  const { workspace, identity } = useProductWorkspace(),
    command = useCommand(),
    cache = useQueryClient();
  const [body, setBody] = useState(""),
    [unavailable, setUnavailable] = useState<string | null>(null);
  const canDecide =
    workspace.role !== "viewer" &&
    (!checkpoint.requiredApproverIds.length ||
      checkpoint.requiredApproverIds.includes(identity.id));
  const values = Object.entries(checkpoint.guarded);
  const decisions: CheckpointDecision[] =
    checkpoint.kind === "input"
      ? ["input"]
      : ["approved", "changes_requested", "rejected"];
  return (
    <div className="checkpoint-review">
      {checkpoint.prompt && (
        <p className="preserve-lines">{checkpoint.prompt}</p>
      )}
      {values.length > 0 && (
        <dl className="checkpoint-values">
          {values.map(([name, value]) => (
            <div key={name}>
              <dt>{name}</dt>
              <dd>
                <ValueView value={value} />
              </dd>
            </div>
          ))}
        </dl>
      )}
      {!canDecide && workspace.role !== "viewer" && (
        <p className="product-note">
          Only the required approvers can decide this checkpoint.
        </p>
      )}
      <label className="checkpoint-response">
        {responseLabel[checkpoint.kind]}
        <Textarea
          aria-label="Checkpoint response"
          value={body}
          onChange={(e) => setBody(e.target.value)}
          rows={3}
          disabled={!canDecide}
        />
      </label>
      <div className="inline-controls">
        {decisions.map((decision) => (
          <Button
            key={decision}
            size="sm"
            variant={
              decision === "approved" || decision === "input"
                ? "default"
                : "secondary"
            }
            disabled={
              !canDecide ||
              command.pending ||
              (decision === "input" && !body.trim())
            }
            onClick={() =>
              void command.run(
                `${checkpoint.id}:${decision}:${body}`,
                async () => {
                  const result = await client.execution.decideCheckpoint({
                    organisationId: workspace.organisation.id,
                    checkpointId: checkpoint.id,
                    resultRevision: checkpoint.resultRevision,
                    decision,
                    body,
                  });
                  if (result.kind === "unavailable")
                    setUnavailable(
                      result.reason === "worker_unreachable"
                        ? "No execution worker is running. The decision was not recorded."
                        : "Execution is turned off. The decision was not recorded.",
                    );
                  else {
                    await cache.invalidateQueries({
                      predicate: (q) =>
                        q.queryKey.includes("overview") ||
                        q.queryKey.includes(checkpoint.runId),
                    });
                    onDecided?.();
                  }
                  return result;
                },
              )
            }
          >
            {decisionLabel[decision]}
          </Button>
        ))}
      </div>
      {unavailable && (
        <p className="product-note" role="status">
          {unavailable}
        </p>
      )}
      <CommandError error={command.error} />
    </div>
  );
}
