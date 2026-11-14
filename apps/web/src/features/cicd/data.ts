import type { CiCdRun } from "@newfront/domain";
import type { RunStripSegment } from "@newfront/ui/components/indicators";
import { useProductWorkspace } from "@/features/workspace";
import { useProductQuery } from "@/features/work/data";
import { client } from "@/utils/orpc";
export function useCiCd() {
  const { workspace } = useProductWorkspace();
  return useProductQuery(["cicd"], (signal) =>
    client.cicd.list({ organisationId: workspace.organisation.id }, { signal }),
  );
}
/** Latest runs across all pipelines, newest first. */
export function useCiCdRuns() {
  const { workspace } = useProductWorkspace();
  return useProductQuery(["cicd", "runs"], (signal) =>
    client.cicd.runs({ organisationId: workspace.organisation.id }, { signal }),
  );
}
export function runsOf(runs: CiCdRun[], pipelineId: string) {
  return runs.filter((run) => run.pipelineId === pipelineId);
}
const day = (date: Date) =>
  date.toLocaleDateString(undefined, { month: "short", day: "numeric" });
/** Oldest to newest, as RunStrip expects. */
export function runSegments(newestFirst: CiCdRun[]): RunStripSegment[] {
  return [...newestFirst].reverse().map((run) => ({
    state: run.state,
    label: `${day(new Date(run.createdAt))} ${new Date(
      run.createdAt,
    ).toLocaleTimeString(undefined, { hour: "numeric", minute: "2-digit" })}`,
  }));
}
export function runDuration(run: {
  startedAt: Date | null;
  finishedAt: Date | null;
}) {
  if (!run.startedAt || !run.finishedAt) return null;
  const seconds = Math.round(
    (new Date(run.finishedAt).getTime() - new Date(run.startedAt).getTime()) /
      1000,
  );
  return seconds < 60
    ? `${seconds}s`
    : `${Math.floor(seconds / 60)}m ${seconds % 60}s`;
}
export function timeAgo(value: Date) {
  const minutes = Math.max(
    0,
    Math.round((Date.now() - new Date(value).getTime()) / 60_000),
  );
  if (minutes < 1) return "now";
  if (minutes < 60) return `${minutes}m ago`;
  if (minutes < 48 * 60) return `${Math.round(minutes / 60)}h ago`;
  return day(new Date(value));
}
export function originLabel(run: CiCdRun) {
  return run.origin.kind === "fixture" ? "Fixture" : "Manual";
}
