import type { ActivityOutcome, AgentRequest } from "@newfront/runtime";
import type { EventCause } from "@newfront/server/product";

/** Identity and authority every activity carries; Temporal is not an authorization boundary. */
export type ActivityContext = {
  organisationId: string;
  runId: string;
  attemptId: string;
  idempotencyKey: string;
  /** The member the run acts for; re-checked before every shared effect. */
  initiatorId: string;
  /** The run's causal chain, carried into the events its effects emit. */
  cause: EventCause;
};

/**
 * Where agent sessions run. Adapters are chosen by AGENT_RUNTIME; the
 * interpreter and activities never depend on a particular harness.
 */
export interface AgentRuntime {
  readonly kind: string;
  /** Simulated runtimes never do real agent work; their attempts are labelled. */
  readonly simulated: boolean;
  /**
   * Runs one attempt. Returns the raw result; the activity validates outputs
   * against the step schema and resolves references before reporting success.
   * May throw `CompleteAsyncError` when the result arrives later.
   */
  run(
    ctx: ActivityContext,
    request: AgentRequest,
    io: { heartbeat(detail?: unknown): void; signal: AbortSignal },
  ): Promise<AgentResult>;
}
export type AgentResult = Pick<ActivityOutcome, "usage"> &
  (
    | { outcome: "success"; outputs: Record<string, unknown> }
    | {
        outcome: "failure";
        reason: "invalid_output" | "agent_failed" | "budget" | "deadline";
      }
    | { outcome: "input_requested"; prompt: string }
  );

/** Delivers `notify` Actions. */
export interface Notifier {
  readonly simulated: boolean;
  notify(
    ctx: ActivityContext,
    message: { userIds: string[]; body: string },
  ): Promise<{ providerRef: string | null }>;
}
/** Delivers `webhook` Actions. */
export interface WebhookSender {
  readonly simulated: boolean;
  send(
    ctx: ActivityContext,
    request: { url: string; payload: Record<string, unknown> },
  ): Promise<{ providerRef: string | null }>;
}
/** Runs `ci` Actions. `none` reports an explicit unsupported failure. */
export interface CiRunner {
  readonly kind: string;
  run(ctx: ActivityContext, repositoryId: string): Promise<ActivityOutcome>;
}
