import { EmptyState } from "@newfront/ui/components/presentation";
import { InboxIcon } from "@newfront/ui/components/icons";
import { RunStateIcon } from "@newfront/ui/components/indicators";
import { useRun } from "@/features/automation/run-view";
import { useState } from "react";
import { Link } from "@tanstack/react-router";
import { Dialog } from "@newfront/ui/components/dialog";
import { ViewHeader, GroupHeading } from "@/components/view-layout";
import { PageLoading, QueryFailure } from "@/components/page-state";
import { useOverview } from "./data";
import {
  CheckpointReview,
  isOpenCheckpoint,
} from "@/features/automation/checkpoint-review";
import { formatShortDate } from "./shared";
export function AttentionPage() {
  const query = useOverview();
  const [selected, setSelected] = useState("");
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
  const checkpoints = query.data.checkpoints.filter(isOpenCheckpoint),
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
            <div className="product-list">
              {rows.map((c) => (
                <CheckpointRow
                  key={c.id}
                  checkpoint={c}
                  onClick={() => setSelected(c.id)}
                />
              ))}
            </div>
          </div>
        ) : null;
      })}
      {failed.length > 0 && (
        <>
          <GroupHeading title="Failed / blocked" count={failed.length} />
          <div className="product-list">
            {failed.map((r) => (
              <Link
                className="product-row attention-row"
                key={r.id}
                to="/runs/$runId"
                params={{ runId: r.id }}
              >
                <RunStateIcon state={r.state} label={false} />
                <span className="attention-title">
                  {r.failureReason ?? "Run failed"}
                </span>
                <time>{formatShortDate(r.updatedAt)}</time>
              </Link>
            ))}
          </div>
        </>
      )}
      {!checkpoints.length && !failed.length && (
        <EmptyState
          icon={<InboxIcon size={28} />}
          title="Nothing needs your attention"
        />
      )}
      {checkpoint && (
        <Dialog
          title={
            groups.find((g) => g.kind === checkpoint.kind)?.label ??
            "Checkpoint"
          }
          onClose={() => setSelected("")}
          className="product-dialog"
        >
          <CheckpointReview
            checkpoint={checkpoint}
            onDecided={() => setSelected("")}
          />
        </Dialog>
      )}
    </section>
  );
}

function CheckpointRow({
  checkpoint,
  onClick,
}: {
  checkpoint: { runId: string; nodeId: string };
  onClick: () => void;
}) {
  const query = useRun(checkpoint.runId);
  return (
    <button
      type="button"
      className="product-row attention-row"
      onClick={onClick}
    >
      <InboxIcon size={14} aria-hidden />
      <span className="attention-title">
        {query.data?.version.definition.name ??
          (query.isError ? "Workflow unavailable" : "Loading…")}
      </span>
      <span className="attention-step">
        {query.data?.version.definition.graph.nodes.find(
          (n) => n.id === checkpoint.nodeId,
        )?.name ?? ""}
      </span>
    </button>
  );
}
