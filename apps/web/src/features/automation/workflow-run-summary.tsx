import { Link } from "@tanstack/react-router";
import {
  RunStateIcon,
  RunStrip,
  runStateLabels,
} from "@newfront/ui/components/indicators";
import type { Run } from "@/utils/orpc";
import { timeAgo } from "@/features/cicd/data";

/** Recent runs of one workflow as a strip (oldest to newest) plus the latest run's state. */
export function WorkflowRunSummary({
  workflowId,
  runs,
}: {
  workflowId: string;
  runs: Run[];
}) {
  const own = runs
    .filter((run) => run.workflowId === workflowId)
    .sort((a, b) => a.createdAt.getTime() - b.createdAt.getTime());
  const last = own.at(-1);
  if (!last) return <span className="wf-run-summary wf-muted">No runs</span>;
  return (
    <span className="wf-run-summary">
      <RunStrip
        segments={own.map((run) => ({
          state: run.state,
          label: timeAgo(run.createdAt),
        }))}
      />
      <Link
        to="/runs/$runId"
        params={{ runId: last.id }}
        className="wf-last-run"
        title={`Latest run: ${runStateLabels[last.state]}`}
      >
        <RunStateIcon state={last.state} label={false} />
        {timeAgo(last.createdAt)}
      </Link>
    </span>
  );
}
