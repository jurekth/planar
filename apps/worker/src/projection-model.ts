import {
  runStatus,
  type AttemptRecord,
  type CheckpointRecord,
  type RunState,
} from "@newfront/runtime";
import type { WorkflowValues } from "@newfront/domain";

/**
 * What the product reads about a run, derived from interpreter state. Only
 * changed attempts and checkpoints are sent, keeping workflow history small.
 * Pure and deterministic: it runs inside the workflow.
 */
export type RunProjection = {
  runId: string;
  state: ReturnType<typeof runStatus>;
  currentNodeId: string | null;
  failureReason: string | null;
  result: WorkflowValues | null;
  spendUsd: number;
  attempts: AttemptRecord[];
  checkpoints: CheckpointRecord[];
};

export function projectState(state: RunState): RunProjection {
  return {
    runId: state.runId,
    state: runStatus(state),
    currentNodeId: state.tokens[0]?.nodeId ?? null,
    failureReason:
      state.final?.state === "failed" || state.stopping?.state === "failed"
        ? (state.final?.reason ?? state.stopping?.reason ?? null)
        : null,
    result: state.final?.result ?? null,
    spendUsd: state.spendUsd,
    attempts: state.attempts,
    checkpoints: state.checkpoints,
  };
}

/** The projection with only records that differ from `previous`. */
export function projectionDelta(
  previous: RunProjection | null,
  next: RunProjection,
): RunProjection {
  const changed = <T extends { id: string }>(before: T[], after: T[]) => {
    const old = new Map(before.map((v) => [v.id, JSON.stringify(v)]));
    return after.filter((v) => old.get(v.id) !== JSON.stringify(v));
  };
  return {
    ...next,
    attempts: changed(previous?.attempts ?? [], next.attempts),
    checkpoints: changed(previous?.checkpoints ?? [], next.checkpoints),
  };
}
