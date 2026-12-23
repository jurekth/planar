import {
  MAX_FOR_EACH_ITEMS,
  type LoopNode,
  actionParams,
  findOutput,
  loopRegions,
  matchesIssue,
  matchesWorkflowValue,
  nodeDataOutputs,
  nodeInputs,
  parallelRegions,
  successfulOutcomes,
  workflowReferences,
  workflowValuesProblems,
  referenceKey,
  type Input,
  type IssueStatus,
  type NodeOf,
  type OutputRef,
  type RunSnapshot,
  type WorkflowGraph,
  type WorkflowNode,
  type WorkflowOutcome,
  type WorkflowValue,
  type WorkflowValues,
} from "@newfront/domain";
import { contentHash, deterministicUuid } from "./hash";
import { resolveRef, ResolutionError } from "./values";
import {
  CORE_VERSION,
  type ActivityOutcome,
  type AttemptRecord,
  type Command,
  type FinalState,
  type RunInput,
  type RunState,
  type Token,
  type WriteSet,
} from "./types";

/** Temporal retries an effect this many times with the same idempotency key. */
const EFFECT_ATTEMPTS = 5;
const RUN_DEADLINE = "run:deadline";

export function initialState(input: {
  runId: string;
  graph: WorkflowGraph;
  snapshot: RunSnapshot;
}): RunState {
  return {
    coreVersion: CORE_VERSION,
    runId: input.runId,
    graph: input.graph,
    snapshot: input.snapshot,
    status: "created",
    stopping: null,
    counter: 0,
    tokens: [],
    outputs: {},
    references: Object.fromEntries(
      input.snapshot.references.map((r) => [r.key, r.fields]),
    ),
    subject: input.snapshot.subject,
    visits: {},
    scopes: {},
    loops: {},
    joins: {},
    approvals: {},
    policies: input.snapshot.effectivePolicies,
    inFlight: {},
    attempts: [],
    checkpoints: [],
    spendUsd: 0,
    final: null,
  };
}

/**
 * Applies one input and runs every token that can proceed without waiting.
 * Pure: the same state and input always produce the same state and commands.
 * The returned state is a fresh copy; the argument is not modified.
 */
export function advance(
  previous: RunState,
  input: RunInput,
): { state: RunState; commands: Command[] } {
  // State is plain JSON (it crosses the Temporal boundary), so a JSON copy is exact.
  const run = new Run(JSON.parse(JSON.stringify(previous)) as RunState);
  run.apply(input);
  return { state: run.state, commands: run.commands };
}

class Run {
  commands: Command[] = [];
  constructor(readonly state: RunState) {}
  private get graph() {
    return this.state.graph;
  }
  private node(id: string): WorkflowNode {
    const node = this.graph.nodes.find((n) => n.id === id);
    if (!node) throw new Error(`Unknown step ${id}`);
    return node;
  }

  apply(input: RunInput) {
    if (this.state.status === "finished") return;
    switch (input.kind) {
      case "started":
        if (this.state.status !== "created") return;
        this.state.status = "running";
        this.commands.push({
          kind: "start_timer",
          commandId: RUN_DEADLINE,
          seconds: this.state.snapshot.limits.timeoutSeconds,
        });
        this.enter(
          this.graph.nodes.find((n) => n.kind === "start")!.id,
          null,
          [],
        );
        break;
      case "activity_completed":
        this.activityCompleted(input.commandId, input);
        break;
      case "activity_failed":
        this.activityFailed(input.commandId, input.error);
        break;
      case "timer_fired":
        this.timerFired(input.commandId);
        break;
      case "checkpoint_decided":
        this.checkpointDecided(input);
        break;
      case "event_received":
        this.eventReceived(input);
        break;
      case "cancel_requested":
        this.stop("canceled", `Canceled by ${input.actorId}`);
        break;
      case "policy_changed":
        this.policyChanged(input.effectivePolicies);
        break;
    }
    this.settle();
  }

  // ---- token movement ------------------------------------------------------

  private enter(
    nodeId: string,
    via: Token["via"],
    frames: Token["frames"],
    id = this.nextId("t"),
    scope: string | null = null,
  ) {
    const token: Token = {
      id,
      nodeId,
      activationId: this.nextId("a"),
      via,
      frames,
      scope,
      attempt: 0,
      wait: { kind: "none" },
      inputAnswer: null,
    };
    this.state.tokens.push(token);
    this.run(token);
  }
  private nextId(prefix: string) {
    return `${prefix}${++this.state.counter}`;
  }
  private follow(token: Token, outcome: WorkflowOutcome) {
    const edge = this.graph.edges.find(
      (e) => e.from === token.nodeId && e.outcome === outcome,
    );
    this.drop(token);
    if (!edge) {
      this.fail(`${this.node(token.nodeId).name} has no ${outcome} route`);
      return;
    }
    this.enter(
      edge.to,
      { from: token.nodeId, outcome },
      token.frames,
      token.id,
      token.scope,
    );
  }
  private drop(token: Token) {
    this.state.tokens = this.state.tokens.filter((t) => t.id !== token.id);
  }

  /** Executes a token's step until it routes onward or waits for the outside world. */
  private run(token: Token) {
    if (this.state.status !== "running") {
      this.drop(token);
      return;
    }
    const node = this.node(token.nodeId);
    if (
      node.kind !== "for_each" &&
      node.kind !== "loop" &&
      node.kind !== "join"
    ) {
      const visits = (this.memory(token).visits[node.id] ?? 0) + 1;
      this.memory(token).visits[node.id] = visits;
      if (node.maxIterations && visits > node.maxIterations) {
        this.drop(token);
        this.fail(
          `${node.name} reached its limit of ${node.maxIterations} iterations`,
        );
        return;
      }
    }
    try {
      switch (node.kind) {
        case "start":
          this.publish(node, token, this.state.snapshot.input);
          return this.follow(token, "next");
        case "agent":
          return this.startAgent(token, node);
        case "action":
          return this.startAction(token, node);
        case "checkpoint":
          return this.openCheckpoint(token, node);
        case "condition":
          return this.follow(
            token,
            this.evaluate(token, node) ? "true" : "false",
          );
        case "wait":
          return this.startWait(token, node);
        case "parallel":
          return this.fanOut(token, node);
        case "join":
          return this.arrive(token, node);
        case "for_each":
        case "loop":
          return this.iterate(token, node);
        case "loop_end":
          return this.completeItem(token, node);
        case "end":
          return this.end(token, node);
      }
    } catch (error) {
      if (!(error instanceof ResolutionError)) throw error;
      this.drop(token);
      this.fail(`${node.name}: ${error.message}`);
    }
  }

  // ---- data ----------------------------------------------------------------

  /** Reads a value from the producer's current successful activation; fails closed. */
  private read(token: Token, ref: OutputRef): WorkflowValue {
    const output = findOutput(this.graph, ref);
    if (!output) throw new ResolutionError("reads an undeclared value");
    const value = resolveRef(
      {
        outputs: this.memory(token).outputs,
        references: this.state.references,
      },
      ref,
    );
    if (!matchesWorkflowValue(output.type, value))
      throw new ResolutionError(`${ref.output} does not match its type`);
    return value;
  }
  private readInputs(token: Token, node: WorkflowNode): WorkflowValues {
    return Object.fromEntries(
      nodeInputs(node).map((input) => {
        if (!input.from) throw new ResolutionError(`${input.name} is unbound`);
        return [input.name, this.read(token, input.from)];
      }),
    );
  }
  private clearOutputs(token: Token, nodeIds: Iterable<string>) {
    for (const id of nodeIds) delete this.memory(token).outputs[id];
  }
  private publish(node: WorkflowNode, token: Token, values: WorkflowValues) {
    this.memory(token).outputs[node.id] = {
      activationId: token.activationId,
      values,
    };
  }

  // ---- attempts ------------------------------------------------------------

  private beginAttempt(token: Token, inputs: WorkflowValues): AttemptRecord {
    token.attempt += 1;
    const key = `run:${this.state.runId}/node:${token.nodeId}/act:${token.activationId}/attempt:${token.attempt}`;
    // A new attempt clears the step's previous values before choosing an outcome.
    this.clearOutputs(token, [token.nodeId]);
    const record: AttemptRecord = {
      id: deterministicUuid(key),
      nodeId: token.nodeId,
      activationId: token.activationId,
      attempt: token.attempt,
      idempotencyKey: key,
      state: "running",
      inputs,
      outputs: null,
      failureReason: null,
      usage: null,
      simulated: false,
      candidates: [],
    };
    this.state.attempts.push(record);
    return record;
  }
  private attemptFor(commandId: string) {
    return this.state.attempts.find((a) => a.idempotencyKey === commandId);
  }
  private dispatch(
    token: Token,
    record: AttemptRecord,
    activity: Extract<Command, { kind: "run_activity" }>["activity"],
    maximumAttempts: number,
  ) {
    token.wait = { kind: "activity", commandId: record.idempotencyKey };
    this.state.inFlight[record.idempotencyKey] = token.id;
    this.commands.push({
      kind: "run_activity",
      commandId: record.idempotencyKey,
      idempotencyKey: record.idempotencyKey,
      activity,
      retry: { maximumAttempts },
      deadlineSeconds: this.state.snapshot.limits.timeoutSeconds,
    });
  }

  private startAgent(token: Token, node: NodeOf<"agent">) {
    const inputs = this.readInputs(token, node);
    const agent = this.state.snapshot.agents[node.agentId];
    if (!agent)
      throw new ResolutionError("its agent was not pinned at admission");
    const record = this.beginAttempt(token, inputs);
    this.dispatch(
      token,
      record,
      {
        kind: "agent",
        nodeId: node.id,
        agentId: node.agentId,
        agent,
        instructions: node.instructions,
        inputs,
        outputSchema: node.outputs,
        repositoryIds: node.repositoryIds,
        allowLatestContext: node.tools.allowLatestContext,
        inputAnswer: token.inputAnswer,
        budgetUsd: Math.max(
          0,
          this.state.snapshot.limits.budgetUsd - this.state.spendUsd,
        ),
        writeSet: {
          repositories: this.state.snapshot.resources
            .filter((r) => node.repositoryIds.includes(r.repoId))
            .map((r) => ({
              repositoryId: r.repoId,
              baseRevision: r.baseRevision,
            })),
          issues: [],
        },
      },
      // Agent retries are new attempts with fresh sessions, owned by the core.
      1,
    );
  }

  private startAction(token: Token, node: NodeOf<"action">) {
    // An approval binds to exact content; changed guarded values reopen review.
    const bound = actionParams(node.action).flatMap((p) =>
      p.param.kind === "bound" && p.param.from ? [p.param.from] : [],
    );
    for (const [checkpointNodeId, approval] of Object.entries(
      this.memory(token).approvals,
    )) {
      if (
        !approval.inputs.some((i) =>
          bound.some((b) => b.nodeId === i.from?.nodeId),
        )
      )
        continue;
      const current = this.guardedValues(token, approval.inputs);
      if (current !== null && contentHash(current) === approval.resultRevision)
        continue;
      const record = this.state.checkpoints.find(
        (c) => c.id === approval.checkpointId,
      );
      if (record) record.invalidated = true;
      delete this.memory(token).approvals[checkpointNodeId];
      this.drop(token);
      this.enter(
        checkpointNodeId,
        token.via,
        token.frames,
        token.id,
        token.scope,
      );
      return;
    }
    const params: Record<string, WorkflowValue> = {};
    const writeSet: WriteSet = { repositories: [], issues: [] };
    for (const p of actionParams(node.action)) {
      let value: WorkflowValue;
      if (p.param.kind === "bound") {
        if (!p.param.from) throw new ResolutionError(`${p.label} is unbound`);
        value = this.read(token, p.param.from);
      } else if (p.name === "issue") {
        if (!this.memory(token).subject)
          throw new ResolutionError("this run has no issue to change");
        value = this.memory(token).subject;
      } else value = p.param.value as WorkflowValue;
      params[p.name] = value;
      if (p.type === "issue") {
        const ref = value as { id: string; version: number };
        writeSet.issues.push({ id: ref.id, expectedVersion: ref.version });
      }
    }
    const record = this.beginAttempt(token, params);
    this.dispatch(
      token,
      record,
      {
        kind: "action",
        nodeId: node.id,
        action: node.action,
        params,
        writeSet,
      },
      EFFECT_ATTEMPTS,
    );
  }

  private activityCompleted(commandId: string, result: ActivityOutcome) {
    const record = this.attemptFor(commandId);
    const tokenId = this.state.inFlight[commandId];
    delete this.state.inFlight[commandId];
    if (!record || record.state !== "running") return;
    record.usage = result.usage;
    record.simulated = result.simulated;
    this.state.spendUsd += result.usage?.costUsd ?? 0;
    for (const ref of result.references)
      this.state.references[ref.key] = ref.fields;
    const token = this.state.tokens.find((t) => t.id === tokenId);
    const node = this.node(record.nodeId);
    if (!token || this.state.status !== "running") {
      // The run is stopping: record what happened, but route nowhere.
      record.state = result.outcome === "success" ? "succeeded" : "canceled";
      if (record.state === "succeeded") record.outputs = result.outputs;
      if (token) this.drop(token);
      return;
    }
    token.wait = { kind: "none" };
    if (result.outcome === "input_requested" && node.kind === "agent") {
      record.state = "failed";
      record.failureReason = "Asked for input";
      this.openInput(token, node, result.prompt ?? "The agent needs input");
      return;
    }
    if (result.outcome !== "success") {
      record.state = "failed";
      record.failureReason = result.reason ?? "failed";
      this.afterAttempt(token, "failure");
      return;
    }
    const declared = nodeDataOutputs(this.graph, node);
    const problems = workflowValuesProblems(declared, result.outputs);
    const unresolved = declared.flatMap((o) =>
      Object.hasOwn(result.outputs, o.name)
        ? workflowReferences(o.type, result.outputs[o.name]!).filter(
            (ref) => !this.state.references[referenceKey(ref)],
          )
        : [],
    );
    if (problems.length || unresolved.length) {
      record.state = "failed";
      record.failureReason = `invalid_output: ${[...problems, ...unresolved.map((r) => `unresolved ${r.kind} reference`)].join("; ")}`;
      this.afterAttempt(token, "failure");
      return;
    }
    record.state = "succeeded";
    record.outputs = result.outputs;
    this.publish(node, token, result.outputs);
    // The run's issue advances only through versions its own Actions commit.
    if (
      node.kind === "action" &&
      actionParams(node.action).some(
        (p) => p.name === "issue" && p.param.kind === "literal",
      )
    ) {
      const issue = result.outputs["issue"] as RunState["subject"];
      if (issue) this.memory(token).subject = issue;
    }
    this.afterAttempt(token, "success");
  }

  private activityFailed(
    commandId: string,
    error: { retryable: boolean; reason: string },
  ) {
    const record = this.attemptFor(commandId);
    const tokenId = this.state.inFlight[commandId];
    delete this.state.inFlight[commandId];
    if (!record || record.state !== "running") return;
    const token = this.state.tokens.find((t) => t.id === tokenId);
    if (!token || this.state.status !== "running") {
      record.state = "canceled";
      record.failureReason = error.reason;
      if (token) this.drop(token);
      return;
    }
    record.state = "failed";
    record.failureReason = error.reason;
    token.wait = { kind: "none" };
    const node = this.node(record.nodeId);
    if (
      node.kind === "agent" &&
      error.retryable &&
      token.attempt < this.state.snapshot.limits.retryAttempts
    ) {
      this.withResolution(token, () => this.startAgent(token, node));
      return;
    }
    this.afterAttempt(token, "failure");
  }

  private afterAttempt(token: Token, outcome: WorkflowOutcome) {
    if (this.state.spendUsd > this.state.snapshot.limits.budgetUsd) {
      this.drop(token);
      this.fail("The run exceeded its budget");
      return;
    }
    this.follow(token, outcome);
  }
  private withResolution(token: Token, run: () => void) {
    try {
      run();
    } catch (error) {
      if (!(error instanceof ResolutionError)) throw error;
      this.drop(token);
      this.fail(`${this.node(token.nodeId).name}: ${error.message}`);
    }
  }

  // ---- checkpoints ---------------------------------------------------------

  private approvers(node: NodeOf<"checkpoint">) {
    return [
      ...new Set(
        this.state.policies
          .filter(
            (p) =>
              node.policyIds.includes(p.policyId) &&
              p.checkpointKinds.includes(node.checkpointKind),
          )
          .flatMap((p) => p.approverIds),
      ),
    ].sort();
  }
  /** Current values of a checkpoint's inputs, keyed as when they were hashed. */
  private guardedValues(token: Token, inputs: Input[]): WorkflowValues | null {
    try {
      return Object.fromEntries(
        inputs.map((input) => {
          if (!input.from)
            throw new ResolutionError(`${input.name} is unbound`);
          return [input.name, this.read(token, input.from)];
        }),
      );
    } catch (error) {
      if (error instanceof ResolutionError) return null;
      throw error;
    }
  }
  private openCheckpoint(token: Token, node: NodeOf<"checkpoint">) {
    const guarded = this.readInputs(token, node);
    const revision = contentHash(guarded);
    const id = deterministicUuid(
      `run:${this.state.runId}/checkpoint:${node.id}/act:${token.activationId}`,
    );
    this.state.checkpoints.push({
      id,
      nodeId: node.id,
      kind: node.checkpointKind,
      requiredApproverIds: this.approvers(node),
      resultRevision: revision,
      guarded,
      prompt: node.prompt,
      decision: null,
      decisionBody: null,
      decidedBy: null,
      invalidated: false,
      closed: false,
    });
    token.wait = {
      kind: "checkpoint",
      checkpointId: id,
      input: node.checkpointKind === "input",
    };
    this.commands.push({
      kind: "open_checkpoint",
      checkpointId: id,
      checkpointKind: node.checkpointKind,
      approvers: this.approvers(node),
      prompt: node.prompt,
      resultRevision: revision,
      guarded,
    });
  }
  /** An agent asked for input: a durable input checkpoint, then a new attempt with the answer. */
  private openInput(token: Token, node: NodeOf<"agent">, prompt: string) {
    const id = deterministicUuid(
      `run:${this.state.runId}/input:${node.id}/act:${token.activationId}/attempt:${token.attempt}`,
    );
    const guarded = { question: prompt };
    const revision = contentHash(guarded);
    this.state.checkpoints.push({
      id,
      nodeId: node.id,
      kind: "input",
      requiredApproverIds: [],
      resultRevision: revision,
      guarded,
      prompt,
      decision: null,
      decisionBody: null,
      decidedBy: null,
      invalidated: false,
      closed: false,
    });
    token.wait = { kind: "checkpoint", checkpointId: id, input: true };
    this.commands.push({
      kind: "open_checkpoint",
      checkpointId: id,
      checkpointKind: "input",
      approvers: [],
      prompt,
      resultRevision: revision,
      guarded,
    });
  }
  private checkpointDecided(
    input: Extract<RunInput, { kind: "checkpoint_decided" }>,
  ) {
    const record = this.state.checkpoints.find(
      (c) => c.id === input.checkpointId,
    );
    // Stale or duplicate decisions never apply: the revision must match exactly.
    if (
      !record ||
      record.decision ||
      record.invalidated ||
      record.closed ||
      record.resultRevision !== input.resultRevision ||
      (record.requiredApproverIds.length &&
        !record.requiredApproverIds.includes(input.actorId)) ||
      (record.kind === "input") !== (input.decision === "input")
    )
      return;
    const token = this.state.tokens.find(
      (t) => t.wait.kind === "checkpoint" && t.wait.checkpointId === record.id,
    );
    if (!token) return;
    record.decision = input.decision;
    record.decisionBody = input.body;
    record.decidedBy = input.actorId;
    token.wait = { kind: "none" };
    const node = this.node(token.nodeId);
    if (node.kind === "agent") {
      token.inputAnswer = input.body;
      this.withResolution(token, () => this.startAgent(token, node));
      return;
    }
    if (node.kind !== "checkpoint") return;
    if (input.decision === "input") {
      this.publish(node, token, { answer: input.body });
      this.follow(token, "success");
      return;
    }
    if (input.decision === "approved")
      this.memory(token).approvals[node.id] = {
        checkpointId: record.id,
        resultRevision: record.resultRevision,
        inputs: node.inputs,
      };
    this.follow(token, input.decision);
  }

  private policyChanged(next: RunState["policies"]) {
    // Requirements can be added, never removed, while a run is in flight.
    for (const policy of next) {
      const current = this.state.policies.find(
        (p) => p.policyId === policy.policyId,
      );
      if (!current) {
        this.state.policies.push(policy);
        continue;
      }
      current.checkpointKinds = [
        ...new Set([...current.checkpointKinds, ...policy.checkpointKinds]),
      ];
      current.approverIds = [
        ...new Set([...current.approverIds, ...policy.approverIds]),
      ];
    }
  }

  // ---- control steps -------------------------------------------------------

  private evaluate(token: Token, node: NodeOf<"condition">): boolean {
    const c = node.condition;
    if (c.kind === "output") {
      if (!c.nodeId) throw new ResolutionError("has no source");
      return (
        this.read(token, {
          nodeId: c.nodeId,
          output: c.output,
          path: c.path,
        }) === c.equals
      );
    }
    const subject = this.memory(token).subject;
    const fields = subject
      ? this.state.references[referenceKey(subject)]
      : null;
    if (!fields) throw new ResolutionError("this run has no issue to test");
    return matchesIssue(c.filter, {
      tagIds: fields["tags"] as string[],
      status: fields["status"] as IssueStatus,
      assigneeId: (fields["assignee"] as string) || null,
    });
  }

  private startWait(token: Token, node: NodeOf<"wait">) {
    const commandId = `wait:${token.activationId}`;
    if (node.wait.kind === "duration") {
      token.wait = { kind: "timer", commandId };
      this.commands.push({
        kind: "start_timer",
        commandId,
        seconds: node.wait.seconds,
      });
      return;
    }
    token.wait = {
      kind: "event",
      commandId,
      event: node.wait.event,
      correlationKey: node.wait.correlationKey,
    };
    this.commands.push({
      kind: "await_event",
      commandId,
      event: node.wait.event,
      correlationKey: node.wait.correlationKey,
      deadlineSeconds: node.deadlineSeconds,
    });
  }
  private timerFired(commandId: string) {
    if (commandId === RUN_DEADLINE) {
      this.stop("failed", "The run reached its deadline");
      return;
    }
    const token = this.state.tokens.find(
      (t) =>
        (t.wait.kind === "timer" || t.wait.kind === "event") &&
        t.wait.commandId === commandId,
    );
    if (!token) return;
    const outcome = token.wait.kind === "timer" ? "success" : "timeout";
    token.wait = { kind: "none" };
    this.follow(token, outcome);
  }
  private eventReceived(input: Extract<RunInput, { kind: "event_received" }>) {
    const token = this.state.tokens.find(
      (t) =>
        t.wait.kind === "event" &&
        t.wait.event === input.event &&
        t.wait.correlationKey === input.correlationKey,
    );
    if (!token) return;
    token.wait = { kind: "none" };
    this.follow(token, "success");
  }

  private fanOut(token: Token, node: NodeOf<"parallel">) {
    const region = parallelRegions(this.graph).find(
      (r) => r.parallel.id === node.id,
    )!;
    // Entering a region clears its branches, so a repeat never exposes an earlier activation.
    for (const branch of region.branches)
      this.clearOutputs(token, branch.nodes);
    const key = `${node.joinId}:${token.activationId}`;
    this.state.joins[key] = { expected: region.branches.length, arrivals: [] };
    this.drop(token);
    region.branches.forEach((branch, index) =>
      this.enter(
        branch.edge.to,
        { from: node.id, outcome: "branch" },
        [...token.frames, { joinId: node.joinId, key, branch: index }],
        undefined,
        token.scope,
      ),
    );
  }
  private arrive(token: Token, node: NodeOf<"join">) {
    const frame = token.frames.at(-1);
    this.drop(token);
    if (!frame || frame.joinId !== node.id) {
      this.fail(`${node.name} was reached outside its parallel step`);
      return;
    }
    const join = this.state.joins[frame.key]!;
    if (join.arrivals.some((a) => a.branch === frame.branch)) return;
    join.arrivals.push({
      branch: frame.branch,
      success: !!token.via && successfulOutcomes.has(token.via.outcome),
    });
    if (join.arrivals.length < join.expected) return;
    delete this.state.joins[frame.key];
    const succeeded =
      node.require === "all"
        ? join.arrivals.every((a) => a.success)
        : join.arrivals.some((a) => a.success);
    const next: Token = {
      ...token,
      id: this.nextId("t"),
      activationId: this.nextId("a"),
      frames: token.frames.slice(0, -1),
      wait: { kind: "none" },
    };
    this.state.tokens.push(next);
    this.follow(next, succeeded ? "success" : "failure");
  }

  /** Item scopes own mutable execution state; inherited values are pinned at dispatch. */
  private memory(
    token: Token,
  ): Pick<RunState, "outputs" | "visits" | "approvals" | "subject"> {
    return token.scope ? this.state.scopes[token.scope]! : this.state;
  }

  private iterate(token: Token, node: LoopNode) {
    const region = loopRegions(this.graph).find((r) => r.owner.id === node.id)!;
    const limit = Math.min(
      MAX_FOR_EACH_ITEMS,
      node.maxIterations ?? MAX_FOR_EACH_ITEMS,
    );
    let items: WorkflowValue[];
    if (node.kind === "for_each") {
      if (!node.items) throw new ResolutionError("has no collection");
      const value = this.read(token, node.items);
      if (!Array.isArray(value)) throw new ResolutionError("needs a list");
      if (value.length > limit)
        throw new ResolutionError(
          `has ${value.length} items; the limit is ${limit}`,
        );
      items = value;
    } else {
      if (!node.maxIterations) throw new ResolutionError("has no repeat limit");
      items = Array.from({ length: limit }, (_, index) => index);
    }
    const key = token.activationId;
    this.clearOutputs(token, [node.id, node.endId, ...region.body]);
    token.wait = { kind: "collection" };
    this.state.loops[key] = {
      nodeId: node.id,
      controller: token,
      items,
      next: 0,
      active: 0,
      pumping: false,
      results: [],
      failed: false,
      stopped: false,
    };
    this.dispatchItems(key, node, region);
  }

  /** An arrival completes this item, not the whole block. Only the controller can leave it. */
  private completeItem(token: Token, end: NodeOf<"loop_end">) {
    const scope = token.scope ? this.state.scopes[token.scope] : undefined;
    const loop = scope ? this.state.loops[scope.loopKey] : undefined;
    const owner = loop ? this.node(loop.nodeId) : undefined;
    if (
      !scope ||
      !loop ||
      !owner ||
      (owner.kind !== "for_each" && owner.kind !== "loop") ||
      owner.endId !== end.id
    )
      throw new ResolutionError("was reached outside its owning block");
    const success = !!token.via && successfulOutcomes.has(token.via.outcome);
    if (!success) {
      loop.failed = true;
      loop.next = loop.items.length;
    } else {
      loop.results[scope.index] = Object.fromEntries(
        end.inputs.map((input) => {
          if (!input.from)
            throw new ResolutionError(`${input.name} is unbound`);
          return [input.name, this.read(token, input.from)];
        }),
      );
      if (owner.kind === "loop" && end.until) {
        const done = this.read(token, end.until);
        if (typeof done !== "boolean")
          throw new ResolutionError("needs a boolean stopping condition");
        if (done) {
          loop.stopped = true;
          loop.next = loop.items.length;
        }
      }
    }
    loop.active -= 1;
    this.drop(token);
    delete this.state.scopes[token.scope!];
    this.dispatchItems(
      scope.loopKey,
      owner,
      loopRegions(this.graph).find((r) => r.owner.id === owner.id)!,
    );
  }

  private dispatchItems(
    key: string,
    node: LoopNode,
    region: ReturnType<typeof loopRegions>[number],
  ) {
    const loop = this.state.loops[key]!;
    if (loop.pumping) return;
    loop.pumping = true;
    // Dispatch can synchronously finish a body. Count the item before entering it,
    // and re-read the live loop so empty/instant bodies cannot finish twice.
    while (
      this.state.status === "running" &&
      this.state.loops[key] &&
      loop.active < (node.kind === "for_each" ? node.concurrency : 1) &&
      loop.next < loop.items.length
    ) {
      const index = loop.next++;
      loop.active += 1;
      const scopeId = `${key}/item:${index}`;
      const parent = this.memory(loop.controller);
      this.state.scopes[scopeId] = {
        loopKey: key,
        index,
        outputs: { ...parent.outputs },
        visits: {},
        approvals: { ...parent.approvals },
        subject: parent.subject,
      };
      this.state.scopes[scopeId]!.outputs[node.id] = {
        activationId: scopeId,
        values:
          node.kind === "for_each"
            ? { item: loop.items[index]!, index }
            : { index, previous: [...loop.results] },
      };
      this.enter(
        region.entry!.to,
        { from: node.id, outcome: "item" },
        loop.controller.frames,
        undefined,
        scopeId,
      );
    }
    loop.pumping = false;
    if (
      this.state.status !== "running" ||
      !this.state.loops[key] ||
      loop.active ||
      loop.next < loop.items.length
    )
      return;
    const controller = this.state.tokens.find(
      (t) => t.id === loop.controller.id,
    )!;
    delete this.state.loops[key];
    const end = region.end!;
    const failed =
      loop.failed || (node.kind === "loop" && !!end.until && !loop.stopped);
    this.drop(controller);
    const finished: Token = {
      ...controller,
      nodeId: end.id,
      activationId: this.nextId("a"),
      wait: { kind: "none" },
    };
    this.state.tokens.push(finished);
    if (!failed) this.publish(end, finished, { results: loop.results });
    this.follow(finished, failed ? "failure" : "done");
  }

  private end(token: Token, node: NodeOf<"end">) {
    this.drop(token);
    if (node.outcome !== "succeeded") {
      this.stop(
        node.outcome,
        node.outcome === "failed" ? `Ended at ${node.name}` : null,
      );
      return;
    }
    const result = this.readInputs(token, node);
    const problems = workflowValuesProblems(this.graph.outputs, result);
    if (problems.length) {
      this.fail(`The workflow result is invalid: ${problems.join("; ")}`);
      return;
    }
    this.stop("succeeded", null, result);
  }

  // ---- stopping ------------------------------------------------------------

  private fail(reason: string) {
    this.stop("failed", reason);
  }
  /**
   * Ends the run. In-flight activities are canceled and must report back
   * before the run finishes, so a cancel is acknowledged only once each
   * effect has stopped.
   */
  private stop(
    state: FinalState,
    reason: string | null,
    result: WorkflowValues | null = null,
  ) {
    if (this.state.status === "finished" || this.state.stopping) return;
    this.state.stopping = { state, reason };
    this.state.status = "stopping";
    if (result) this.state.final = { state, result, reason };
    for (const checkpoint of this.state.checkpoints)
      if (!checkpoint.decision && !checkpoint.invalidated)
        checkpoint.closed = true;
    for (const token of this.state.tokens)
      if (token.wait.kind !== "activity") this.drop(token);
    for (const commandId of Object.keys(this.state.inFlight))
      this.commands.push({ kind: "cancel_activity", commandId });
  }
  /** Finishes once a stopping run has no work in flight. */
  private settle() {
    if (
      this.state.status !== "stopping" ||
      Object.keys(this.state.inFlight).length
    )
      return;
    const stopping = this.state.stopping!;
    const result = this.state.final?.result ?? null;
    this.state.status = "finished";
    this.state.final = {
      state: stopping.state,
      result,
      reason: stopping.reason,
    };
    this.state.tokens = [];
    this.commands.push({
      kind: "finish",
      state: stopping.state,
      result,
      reason: stopping.reason,
    });
  }
}

/** The run state the product shows, derived from interpreter state. */
export function runStatus(
  state: RunState,
): "pending" | "running" | "waiting_on_human" | FinalState {
  if (state.final && state.status === "finished") return state.final.state;
  if (state.status === "created") return "pending";
  if (state.status === "stopping") return "running";
  const tokens = state.tokens.filter((t) => t.wait.kind !== "collection");
  return tokens.length && tokens.every((t) => t.wait.kind === "checkpoint")
    ? "waiting_on_human"
    : "running";
}
