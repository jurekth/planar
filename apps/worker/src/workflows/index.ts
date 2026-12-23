import {
  ActivityCancellationType,
  ActivityFailure,
  ApplicationFailure,
  CancellationScope,
  CancelledFailure,
  TimeoutFailure,
  condition,
  defineSignal,
  proxyActivities,
  setHandler,
  sleep,
  workflowInfo,
} from "@temporalio/workflow";
import {
  SearchAttributeType,
  defineSearchAttributeKey,
} from "@temporalio/common";
import {
  advance,
  initialState,
  type Command,
  type FinalState,
  type RunInput,
} from "@newfront/runtime";
import type { WorkflowValues } from "@newfront/domain";
import type { Activities } from "../activities";
import {
  projectState,
  projectionDelta,
  type RunProjection,
} from "../projection-model";

export type CheckpointDecidedSignal = Extract<
  RunInput,
  { kind: "checkpoint_decided" }
>;
export type EventReceivedSignal = Extract<RunInput, { kind: "event_received" }>;
export const checkpointDecided =
  defineSignal<[Omit<CheckpointDecidedSignal, "kind">]>("checkpointDecided");
export const eventReceived =
  defineSignal<[Omit<EventReceivedSignal, "kind">]>("eventReceived");
export const cancelRequested =
  defineSignal<[{ actorId: string }]>("cancelRequested");
export const policyChanged =
  defineSignal<
    [Extract<RunInput, { kind: "policy_changed" }>["effectivePolicies"]]
  >("policyChanged");

const { loadRun, projectRun, recordScheduledOccurrence } =
  proxyActivities<Activities>({
    startToCloseTimeout: "1 minute",
    retry: { maximumAttempts: 20 },
  });

/** Set by Temporal on workflows a Schedule starts. */
const scheduledStartTime = defineSearchAttributeKey(
  "TemporalScheduledStartTime",
  SearchAttributeType.DATETIME,
);
/**
 * One occurrence of a schedule trigger. It only records the occurrence as a
 * product event; routing and admission then treat it like any other event.
 */
export async function scheduledTrigger(triggerId: string): Promise<void> {
  const scheduledAt =
    workflowInfo().typedSearchAttributes.get(scheduledStartTime);
  if (!scheduledAt)
    throw ApplicationFailure.nonRetryable(
      "scheduledTrigger runs only from a trigger schedule",
    );
  await recordScheduledOccurrence(triggerId, scheduledAt.toISOString());
}

/**
 * The one generic interpreter. All graph semantics live in the pure core
 * (`@newfront/runtime`); this loop only maps its commands to Temporal
 * primitives and feeds results back as inputs, in history order.
 */
export async function interpretRun(runId: string): Promise<{
  state: FinalState;
  result: WorkflowValues | null;
  reason: string | null;
}> {
  const loaded = await loadRun(runId);
  let state = initialState({
    runId,
    graph: loaded.graph,
    snapshot: loaded.snapshot,
  });
  const queue: RunInput[] = [{ kind: "started" }];
  const scopes = new Map<string, CancellationScope>();
  const seen = new Set<string>();
  const once = (key: string) => !seen.has(key) && !!seen.add(key);

  setHandler(checkpointDecided, (signal) => {
    if (once(`checkpoint:${signal.checkpointId}`))
      queue.push({ kind: "checkpoint_decided", ...signal });
  });
  setHandler(eventReceived, (signal) => {
    if (once(`event:${signal.eventId}`))
      queue.push({ kind: "event_received", ...signal });
  });
  setHandler(cancelRequested, (signal) => {
    if (once("cancel"))
      queue.push({ kind: "cancel_requested", actorId: signal.actorId });
  });
  setHandler(policyChanged, (effectivePolicies) => {
    queue.push({ kind: "policy_changed", effectivePolicies });
  });

  function execute(command: Command) {
    switch (command.kind) {
      case "run_activity": {
        const { activity } = command;
        const proxies = proxyActivities<Activities>({
          startToCloseTimeout: `${command.deadlineSeconds}s`,
          heartbeatTimeout: activity.kind === "agent" ? "2 minutes" : undefined,
          retry: { maximumAttempts: command.retry.maximumAttempts },
          // Effects must confirm they stopped. Simulated agent sessions have
          // nothing to stop; real runtimes switch to waiting for confirmation.
          cancellationType:
            activity.kind === "action"
              ? ActivityCancellationType.WAIT_CANCELLATION_COMPLETED
              : ActivityCancellationType.TRY_CANCEL,
        });
        const attempt = state.attempts.find(
          (a) => a.idempotencyKey === command.idempotencyKey,
        )!;
        const envelope = {
          runId,
          idempotencyKey: command.idempotencyKey,
          attemptId: attempt.id,
        };
        const scope = new CancellationScope();
        scopes.set(command.commandId, scope);
        scope
          .run(() =>
            activity.kind === "agent"
              ? proxies.runAgent(envelope, activity)
              : proxies.runAction(envelope, activity),
          )
          .then(
            (outcome) =>
              queue.push({
                kind: "activity_completed",
                commandId: command.commandId,
                ...outcome,
              }),
            (error: unknown) =>
              queue.push({
                kind: "activity_failed",
                commandId: command.commandId,
                error: classify(error),
              }),
          )
          .finally(() => scopes.delete(command.commandId));
        return;
      }
      case "start_timer":
        void sleep(command.seconds * 1000).then(() =>
          queue.push({ kind: "timer_fired", commandId: command.commandId }),
        );
        return;
      case "await_event":
        void sleep(command.deadlineSeconds * 1000).then(() =>
          queue.push({ kind: "timer_fired", commandId: command.commandId }),
        );
        return;
      case "cancel_activity":
        scopes.get(command.commandId)?.cancel();
        return;
      case "open_checkpoint":
      case "finish":
        // Checkpoints surface through the projection; decisions arrive as signals.
        return;
    }
  }

  let projected: RunProjection | null = null;
  for (;;) {
    await condition(() => queue.length > 0);
    const input = queue.shift()!;
    const next = advance(state, input);
    state = next.state;
    for (const command of next.commands) execute(command);
    const projection = projectState(state);
    await projectRun(projectionDelta(projected, projection));
    projected = projection;
    const finish = next.commands.find((c) => c.kind === "finish");
    if (finish)
      return {
        state: finish.state,
        result: finish.result,
        reason: finish.reason,
      };
  }
}

/** Infrastructure failures may retry as a new attempt; product failures and cancellations do not. */
function classify(error: unknown): { retryable: boolean; reason: string } {
  const cause = error instanceof ActivityFailure ? error.cause : error;
  if (cause instanceof CancelledFailure)
    return { retryable: false, reason: "canceled" };
  if (cause instanceof TimeoutFailure)
    return { retryable: true, reason: `timeout: ${cause.timeoutType}` };
  if (cause instanceof ApplicationFailure)
    return { retryable: !cause.nonRetryable, reason: cause.message };
  return {
    retryable: true,
    reason: error instanceof Error ? error.message : "failed",
  };
}
