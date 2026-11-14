import { useState } from "react";
import type { CiCdRun } from "@newfront/domain";
import {
  RunStateIcon,
  RunStrip,
  runStateLabels,
} from "@newfront/ui/components/indicators";
import { ChevronRightIcon } from "@newfront/ui/components/icons";
import { EmptyState } from "@newfront/ui/components/presentation";
import { HistoryIcon } from "@newfront/ui/components/icons";
import { originLabel, runDuration, timeAgo } from "./data";

type Step = { id: string; name: string };

/** Newest first; each row expands to the per-step outcome of that run. */
export function RunHistory({
  runs,
  steps,
}: {
  runs: CiCdRun[];
  steps: Step[];
}) {
  const [open, setOpen] = useState<string | null>(null);
  return (
    <section className="cicd-history" aria-labelledby="cicd-history-title">
      <div className="cicd-section-heading">
        <h2 id="cicd-history-title">Run history</h2>
        <span className="cicd-count">{runs.length}</span>
      </div>
      {!runs.length ? (
        <EmptyState icon={<HistoryIcon size={24} />} title="No runs yet" />
      ) : (
        <ul className="cicd-run-list">
          {runs.map((run) => {
            const expanded = open === run.id;
            return (
              <li key={run.id}>
                <button
                  className="cicd-run-row ui-row"
                  aria-expanded={expanded}
                  onClick={() => setOpen(expanded ? null : run.id)}
                >
                  <ChevronRightIcon size={12} className="cicd-run-chevron" />
                  <RunStateIcon state={run.state} />
                  <span className="cicd-run-commit">
                    {run.commitId?.slice(0, 7) ?? "—"}
                  </span>
                  <span className="cicd-run-origin">{originLabel(run)}</span>
                  <RunStrip
                    limit={steps.length || 12}
                    segments={run.steps.map((step) => ({
                      state: step.state,
                      label: step.stepName,
                    }))}
                  />
                  <span className="cicd-run-duration">
                    {runDuration(run) ?? runStateLabels[run.state]}
                  </span>
                  <time
                    className="cicd-run-time"
                    dateTime={new Date(run.createdAt).toISOString()}
                    title={new Date(run.createdAt).toLocaleString()}
                  >
                    {timeAgo(run.createdAt)}
                  </time>
                </button>
                {expanded && (
                  <ol className="cicd-run-steps">
                    {run.steps.map((step) => (
                      <li key={step.id}>
                        <RunStateIcon state={step.state} label={false} />
                        <span>{step.stepName}</span>
                        <span className="cicd-muted">
                          {runStateLabels[step.state]}
                          {runDuration(step) ? ` · ${runDuration(step)}` : ""}
                        </span>
                      </li>
                    ))}
                  </ol>
                )}
              </li>
            );
          })}
        </ul>
      )}
    </section>
  );
}
