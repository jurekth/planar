import type {
  Action,
  AgentDefinition,
  CheckpointDecision,
  CheckpointKind,
  EffectivePolicy,
  EventKind,
  NodeAttempt,
  Input,
  Output,
  PinnedReference,
  ReferenceSnapshot,
  RunSnapshot,
  Usage,
  WorkflowGraph,
  WorkflowOutcome,
  WorkflowValue,
  WorkflowValues,
} from "@newfront/domain";

/** Bumped whenever interpreter semantics change; runs record the version they started on. */
export const CORE_VERSION = 2;

export type WriteSet = {
  repositories: { repositoryId: string; baseRevision: string }[];
  issues: { id: string; expectedVersion: number }[];
};
export type AgentRequest = {
  kind: "agent";
  nodeId: string;
  agentId: string;
  agent: AgentDefinition;
  /** Step instructions; the agent definition owns its own. */
  instructions: string;
  /** Only explicitly bound values. Agents never inherit run history. */
  inputs: WorkflowValues;
  outputSchema: Output[];
  repositoryIds: string[];
  allowLatestContext: boolean;
  /** Answer to this step's own earlier input request, if any. */
  inputAnswer: string | null;
  budgetUsd: number;
  writeSet: WriteSet;
};
export type ActionRequest = {
  kind: "action";
  nodeId: string;
  action: Action;
  /** Resolved bound and literal parameter values, by parameter name. */
  params: Record<string, WorkflowValue>;
  writeSet: WriteSet;
};
export type ActivityRequest = AgentRequest | ActionRequest;

export type ActivityOutcome = {
  outcome: "success" | "failure" | "input_requested";
  outputs: WorkflowValues;
  usage: Usage | null;
  /** Failure reason, e.g. invalid_output, conflict, unsupported_action. */
  reason: string | null;
  /** Question for an input checkpoint when the agent asked for input. */
  prompt: string | null;
  /** Typed fields for every reference in `outputs`, read by the activity under ownership checks. */
  references: ReferenceSnapshot[];
  simulated: boolean;
};

export type RunInput =
  | { kind: "started" }
  | ({ kind: "activity_completed"; commandId: string } & ActivityOutcome)
  | {
      kind: "activity_failed";
      commandId: string;
      error: { retryable: boolean; reason: string };
    }
  | { kind: "timer_fired"; commandId: string }
  | {
      kind: "checkpoint_decided";
      checkpointId: string;
      resultRevision: string;
      decision: CheckpointDecision;
      actorId: string;
      body: string;
    }
  | {
      kind: "event_received";
      event: EventKind;
      correlationKey: string;
      eventId: string;
    }
  | { kind: "cancel_requested"; actorId: string }
  | { kind: "policy_changed"; effectivePolicies: EffectivePolicy[] };

export type FinalState = "succeeded" | "failed" | "canceled" | "skipped";
export type Command =
  | {
      kind: "run_activity";
      commandId: string;
      idempotencyKey: string;
      activity: ActivityRequest;
      /** Temporal retries reuse the same idempotency key. */
      retry: { maximumAttempts: number };
      deadlineSeconds: number;
    }
  | { kind: "start_timer"; commandId: string; seconds: number }
  | {
      kind: "open_checkpoint";
      checkpointId: string;
      checkpointKind: CheckpointKind;
      approvers: string[];
      prompt: string;
      resultRevision: string;
      guarded: WorkflowValues;
    }
  | {
      kind: "await_event";
      commandId: string;
      event: EventKind;
      correlationKey: string;
      deadlineSeconds: number;
    }
  | { kind: "cancel_activity"; commandId: string }
  | {
      kind: "finish";
      state: FinalState;
      result: WorkflowValues | null;
      reason: string | null;
    };

/** One branch of a structured parallel region a token is inside. */
type Frame = { joinId: string; key: string; branch: number };
export type Token = {
  id: string;
  nodeId: string;
  activationId: string;
  /** The route that brought the token here. */
  via: { from: string; outcome: WorkflowOutcome } | null;
  frames: Frame[];
  /** Item-local execution memory; parallel branches within an item share it. */
  scope: string | null;
  attempt: number;
  wait:
    | { kind: "none" }
    | { kind: "collection" }
    | { kind: "activity"; commandId: string }
    | { kind: "checkpoint"; checkpointId: string; input: boolean }
    | { kind: "timer"; commandId: string }
    | {
        kind: "event";
        commandId: string;
        event: EventKind;
        correlationKey: string;
      };
  /** The answer for an agent's next attempt after it requested input. */
  inputAnswer: string | null;
};
export type AttemptRecord = Omit<
  NodeAttempt,
  "organisationId" | "runId" | "startedAt" | "finishedAt" | "transcriptRef"
>;
export type CheckpointRecord = {
  id: string;
  nodeId: string;
  kind: CheckpointKind;
  requiredApproverIds: string[];
  resultRevision: string;
  guarded: WorkflowValues;
  prompt: string;
  decision: CheckpointDecision | null;
  decisionBody: string | null;
  decidedBy: string | null;
  invalidated: boolean;
  /** Closed without a decision because the run ended. */
  closed: boolean;
};
export type RunState = {
  coreVersion: number;
  runId: string;
  graph: WorkflowGraph;
  snapshot: RunSnapshot;
  status: "created" | "running" | "stopping" | "finished";
  /** Why the run is stopping: a cancel request or a failure that must drain in-flight work. */
  stopping: { state: FinalState; reason: string | null } | null;
  counter: number;
  tokens: Token[];
  /** Latest successful values per producer in its current activation. */
  outputs: Record<string, { activationId: string; values: WorkflowValues }>;
  references: Record<string, Record<string, WorkflowValue>>;
  subject: Extract<PinnedReference, { kind: "issue" }> | null;
  visits: Record<string, number>;
  scopes: Record<
    string,
    Pick<RunState, "outputs" | "visits" | "approvals" | "subject"> & {
      loopKey: string;
      index: number;
    }
  >;
  loops: Record<
    string,
    {
      nodeId: string;
      controller: Token;
      items: WorkflowValue[];
      next: number;
      active: number;
      pumping: boolean;
      failed: boolean;
      stopped: boolean;
      results: WorkflowValue[];
    }
  >;
  joins: Record<
    string,
    { expected: number; arrivals: { branch: number; success: boolean }[] }
  >;
  /** The latest approval of each checkpoint step, with what it guarded. */
  approvals: Record<
    string,
    { checkpointId: string; resultRevision: string; inputs: Input[] }
  >;
  policies: EffectivePolicy[];
  inFlight: Record<string, string>;
  attempts: AttemptRecord[];
  checkpoints: CheckpointRecord[];
  spendUsd: number;
  final: {
    state: FinalState;
    result: WorkflowValues | null;
    reason: string | null;
  } | null;
};
