import { readFileSync } from "node:fs";
import { z } from "zod";
import { CompleteAsyncError, Context } from "@temporalio/activity";
import type { Db } from "@newfront/db";
import { scriptedAgentTask } from "@newfront/db/schema/execution";
import {
  PinnedReferenceSchema,
  isResourceKind,
  type WorkflowValue,
  type WorkflowValueType,
} from "@newfront/domain";
import type { AgentRequest } from "@newfront/runtime";
import type { ActivityContext, AgentResult, AgentRuntime } from "../ports";

/**
 * A typed fixture for one agent, or one agent at one step. Fixtures are opt-in
 * test data; every attempt they produce is persisted and shown as simulated.
 */
const FixtureSchema = z
  .object({
    outcome: z
      .enum(["success", "failure", "input_requested"])
      .default("success"),
    outputs: z.record(z.string(), z.json()).default({}),
    reason: z
      .enum(["invalid_output", "agent_failed", "budget", "deadline"])
      .default("agent_failed"),
    prompt: z.string().default("The scripted agent needs input."),
    delayMs: z.number().int().min(0).max(600_000).default(1500),
  })
  .strict();
type Fixture = z.infer<typeof FixtureSchema>;
const FixtureFileSchema = z.record(z.string(), FixtureSchema);

/**
 * Simulated agent runtime for development (execution plan milestone 1).
 *
 * - `fixture` returns a typed fixture keyed by `agentId:nodeId` or `agentId`,
 *   or, without one, schema-shaped placeholder values after a short delay.
 * - `manual` parks the attempt; a developer submits outcome and outputs from
 *   the run page, and the dispatcher completes the activity asynchronously.
 *
 * It never writes git and never claims real work: attempts are `simulated`.
 */
export class ScriptedAgentRuntime implements AgentRuntime {
  readonly kind = "scripted";
  readonly simulated = true;
  private readonly fixtures: Record<string, Fixture>;
  constructor(
    private readonly db: Db,
    private readonly mode: "fixture" | "manual",
    fixturesPath?: string,
  ) {
    this.fixtures = fixturesPath
      ? FixtureFileSchema.parse(JSON.parse(readFileSync(fixturesPath, "utf8")))
      : {};
  }

  async run(
    ctx: ActivityContext,
    request: AgentRequest,
    io: { heartbeat(detail?: unknown): void; signal: AbortSignal },
  ): Promise<AgentResult> {
    if (this.mode === "manual") {
      const info = Context.current().info;
      await this.db
        .insert(scriptedAgentTask)
        .values({
          idempotencyKey: ctx.idempotencyKey,
          organisationId: ctx.organisationId,
          runId: ctx.runId,
          attemptId: ctx.attemptId,
          nodeId: request.nodeId,
          taskToken: Buffer.from(info.taskToken).toString("base64"),
          request: {
            outputSchema: request.outputSchema,
            inputs: request.inputs,
          },
        })
        .onConflictDoNothing();
      throw new CompleteAsyncError();
    }
    const fixture =
      this.fixtures[`${request.agentId}:${request.nodeId}`] ??
      this.fixtures[request.agentId] ??
      FixtureSchema.parse({});
    await pause(fixture.delayMs, io);
    switch (fixture.outcome) {
      case "failure":
        return { outcome: "failure", reason: fixture.reason, usage: null };
      case "input_requested":
        if (request.inputAnswer === null)
          return {
            outcome: "input_requested",
            prompt: fixture.prompt,
            usage: null,
          };
        break;
      case "success":
        break;
    }
    const outputs: Record<string, unknown> = {};
    for (const field of request.outputSchema) {
      if (Object.hasOwn(fixture.outputs, field.name)) {
        outputs[field.name] = fixture.outputs[field.name];
        continue;
      }
      const value = placeholder(field.type, field.name, request);
      // A placeholder cannot invent a workspace reference; the activity's
      // validation then fails the attempt with invalid_output.
      if (value !== undefined) outputs[field.name] = value;
    }
    return { outcome: "success", outputs, usage: null };
  }
}

async function pause(
  ms: number,
  io: { heartbeat(detail?: unknown): void; signal: AbortSignal },
) {
  const end = Date.now() + ms;
  while (Date.now() < end) {
    io.signal.throwIfAborted();
    io.heartbeat();
    await new Promise((resolve) =>
      setTimeout(resolve, Math.min(500, end - Date.now())),
    );
  }
}

/**
 * Schema-shaped placeholder values. Booleans are false and lists of plain
 * values are empty so default routes stay predictable; lists of objects get
 * two entries so batch Actions and For each loops have something to work on.
 * References are reused from the step's own inputs, never invented.
 */
function placeholder(
  type: WorkflowValueType,
  name: string,
  request: AgentRequest,
): WorkflowValue | undefined {
  if (type === "string") return `Simulated ${name} from ${request.agent.name}`;
  if (type === "number") return 1;
  if (type === "boolean") return false;
  if (isResourceKind(type)) return findReference(type, request.inputs);
  if (type.kind === "array") {
    if (typeof type.items !== "object") return [];
    const items = [1, 2].map((n) =>
      placeholder(type.items, `${name} ${n}`, request),
    );
    return items.every((v) => v !== undefined)
      ? (items as WorkflowValue[])
      : [];
  }
  const record: Record<string, WorkflowValue> = {};
  for (const field of type.fields) {
    const value = placeholder(
      field.type,
      field.name === "title" ? name : field.name,
      request,
    );
    if (value === undefined) return undefined;
    record[field.name] = value;
  }
  return record;
}
function findReference(
  kind: string,
  value: unknown,
): WorkflowValue | undefined {
  const parsed = PinnedReferenceSchema.safeParse(value);
  if (parsed.success && parsed.data.kind === kind) return parsed.data;
  if (value && typeof value === "object")
    for (const item of Object.values(value)) {
      const found = findReference(kind, item);
      if (found) return found;
    }
  return undefined;
}
