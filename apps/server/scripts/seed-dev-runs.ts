// Fabricated workflow runs for the dev fixtures (see seed-dev.ts). Nothing here
// executed: every run, attempt and checkpoint exists only so the UI can be reviewed
// with data, and every failure reason carries the fixture label.
import { createHash } from "node:crypto";
import { CORE_VERSION } from "@newfront/runtime";
import { and, eq, inArray, like } from "drizzle-orm";
import type { Db } from "@newfront/db";
import { repository } from "@newfront/db/schema/repository";
import { configuration, workflowVersion } from "@newfront/db/schema/automation";
import {
  workflowRun,
  workflowNodeAttempt,
  workflowCheckpoint,
} from "@newfront/db/schema/execution";
import {
  workflowParameters,
  type WorkflowValue,
  type WorkflowValueType,
  type WorkflowResourceKind,
  type IssueStatus,
  type RunState,
  type UserId,
} from "@newfront/domain";

const MARK = "[dev fixture]";
const ago = (minutes: number) => new Date(Date.now() - minutes * 60_000);

type Tx = Parameters<Parameters<Db["transaction"]>[0]>[0];
type Version = typeof workflowVersion.$inferSelect;
type Node = Version["definition"]["graph"]["nodes"][number];

// How far a fabricated run got. `at` is the node it stopped on; nodes before it
// succeeded (or were skipped) and nodes after it never started.
const scenarios: { final: RunState; at: number | "last" | "checkpoint" }[] = [
  { final: "succeeded", at: "last" },
  { final: "succeeded", at: "last" },
  { final: "failed", at: 1 },
  { final: "succeeded", at: "last" },
  { final: "waiting_on_human", at: "checkpoint" },
  { final: "canceled", at: 1 },
  { final: "succeeded", at: "last" },
  { final: "running", at: 1 },
  { final: "failed", at: "checkpoint" },
  { final: "succeeded", at: "last" },
];
const terminal: RunState[] = ["succeeded", "failed", "canceled", "skipped"];

/** Deterministic pseudo-random in [0, 1), so re-seeding gives the same shapes. */
function random(seed: number) {
  const x = Math.sin(seed * 9301 + 49297) * 233280;
  return x - Math.floor(x);
}

/** Plausible wall-clock seconds a node of this kind would take. */
function durationSeconds(node: Node, seed: number) {
  const r = random(seed);
  switch (node.kind) {
    case "agent":
      return Math.round(90 + r * 600);
    case "checkpoint":
      return Math.round(120 + r * 2400);
    case "wait":
      return Math.round(60 + r * 240);
    case "action":
      return Math.round(2 + r * 18);
    default:
      return 1;
  }
}

function sampleValue(
  type: WorkflowValueType,
  resources: Partial<Record<WorkflowResourceKind, string>>,
): WorkflowValue | undefined {
  if (type === "string") return `${MARK} sample`;
  if (type === "number") return 3;
  if (type === "boolean") return true;
  // Fixture references pin the first version; code changes are never fabricated.
  if (typeof type === "string") {
    const id = resources[type];
    if (!id || type === "code_change") return undefined;
    return type === "issue"
      ? { kind: type, id, version: 1 }
      : type === "project"
        ? { kind: type, id, revision: 1 }
        : { kind: type, id };
  }
  if (type.kind === "array") {
    const value = sampleValue(type.items, resources);
    return value === undefined ? [] : [value];
  }
  const fields = type.fields.map(
    (field) => [field.name, sampleValue(field.type, resources)] as const,
  );
  return fields.some(([, value]) => value === undefined)
    ? undefined
    : (Object.fromEntries(fields) as WorkflowValue);
}
function placeholderOutputs(
  node: Node,
  resources: Partial<Record<WorkflowResourceKind, string>>,
) {
  if (node.kind !== "agent" || !node.outputs.length) return null;
  const values = node.outputs.map(
    (o) => [o.name, sampleValue(o.type, resources)] as const,
  );
  return values.some(([, value]) => value === undefined)
    ? null
    : (Object.fromEntries(values) as Record<string, WorkflowValue>);
}

/** Removes the runs, attempts and checkpoints of the given (fixture) issues. */
export async function removeFixtureRuns(tx: Tx, issueIds: string[]) {
  const runs = await tx
    .select({ id: workflowRun.id })
    .from(workflowRun)
    .where(inArray(workflowRun.issueId, issueIds));
  const runIds = runs.map((v) => v.id);
  if (runIds.length) {
    await tx
      .delete(workflowCheckpoint)
      .where(inArray(workflowCheckpoint.runId, runIds));
    await tx
      .delete(workflowNodeAttempt)
      .where(inArray(workflowNodeAttempt.runId, runIds));
  }
  await tx.delete(workflowRun).where(inArray(workflowRun.issueId, issueIds));
}

/**
 * Gives every workflow at least two published versions so version history and
 * per-version runs can be reviewed. Added versions copy the current draft and are
 * labelled in their changelog; they are replaced on every seed.
 */
async function publishFixtureVersions(
  tx: Tx,
  organisationId: string,
  actorId: string,
) {
  await tx
    .delete(workflowVersion)
    .where(
      and(
        eq(workflowVersion.organisationId, organisationId),
        like(workflowVersion.changelog, `${MARK}%`),
      ),
    );
  const workflows = (
    await tx
      .select()
      .from(configuration)
      .where(eq(configuration.organisationId, organisationId))
  ).filter((v) => v.definition.kind === "workflow");
  for (const workflow of workflows) {
    const existing = await tx
      .select({ number: workflowVersion.number })
      .from(workflowVersion)
      .where(eq(workflowVersion.workflowId, workflow.id));
    let next = Math.max(0, ...existing.map((v) => v.number)) + 1;
    for (let i = existing.length; i < 2; i++, next++)
      await tx.insert(workflowVersion).values({
        id: crypto.randomUUID(),
        organisationId,
        workflowId: workflow.id,
        number: next,
        definition: workflow.definition as never,
        changelog: `${MARK} ${next === 1 ? "Initial version" : "Adjust routing"}`,
        contentHash: createHash("sha256")
          .update(JSON.stringify(workflow.definition))
          .digest("hex"),
        createdBy: actorId,
        createdAt: ago(60 * 24 * (3 - next)),
      });
  }
}

/**
 * Mixed outcomes for every published version of every workflow: staggered start
 * times, realistic node durations, trigger-started runs, and checkpoints waiting
 * for a human. Returns the number of runs created.
 */
export async function seedRuns(
  tx: Tx,
  input: {
    organisationId: string;
    actorId: string;
    issues: { id: string; status: IssueStatus }[];
    triggerIds: string[];
  },
) {
  const { organisationId, actorId, issues, triggerIds } = input;
  await publishFixtureVersions(tx, organisationId, actorId);
  const configs = await tx
    .select()
    .from(configuration)
    .where(eq(configuration.organisationId, organisationId));
  const [source] = await tx
    .select({ id: repository.id })
    .from(repository)
    .where(eq(repository.organisationId, organisationId))
    .limit(1);
  const resources: Partial<Record<WorkflowResourceKind, string>> = {
    project: configs.find((c) => c.definition.kind === "project")?.id,
    agent: configs.find((c) => c.definition.kind === "agent")?.id,
    repository: source?.id,
  };
  const versions = await tx
    .select()
    .from(workflowVersion)
    .where(eq(workflowVersion.organisationId, organisationId))
    .orderBy(workflowVersion.workflowId, workflowVersion.number);
  // Live runs belong on open issues.
  const open = issues.filter((v) => v.status === "active");
  let count = 0;
  for (const [versionIndex, version] of versions.entries()) {
    const nodes = version.definition.graph.nodes.filter(
      (n) => n.kind !== "start",
    );
    const total = versionIndex === versions.length - 1 ? 16 : 8;
    for (let j = 0; j < total; j++) {
      const { final, at } =
        scenarios[(j * 3 + versionIndex) % scenarios.length]!;
      const checkpointAt = nodes.findIndex((n) => n.kind === "checkpoint");
      const stop = Math.min(
        nodes.length - 1,
        at === "last"
          ? nodes.length - 1
          : at === "checkpoint"
            ? checkpointAt >= 0
              ? checkpointAt
              : 1
            : at,
      );
      const live = !terminal.includes(final);
      const pool = live ? open : issues;
      const issueId = pool[(versionIndex + j * 2) % pool.length]!.id;
      // Live runs are recent; settled ones are spread over the past days.
      const startedMinutes = live
        ? 80 + random(count) * 120
        : 45 + 95 * (count + 1) + random(count) * 40;
      const runId = crypto.randomUUID();
      const fromTrigger = triggerIds.length > 0 && j % 3 === 1;
      // Seconds remaining until now; attempts consume it front to back.
      let cursor = startedMinutes * 60;
      const attempts: (typeof workflowNodeAttempt.$inferInsert)[] = [];
      // A live run also shows the next step as pending.
      const reached = Math.min(nodes.length - 1, live ? stop + 1 : stop);
      for (let k = 0; k <= reached; k++) {
        const node = nodes[k]!;
        const state: RunState =
          k < stop
            ? node.kind === "condition" && k % 2 === 1
              ? "skipped"
              : "succeeded"
            : k === stop
              ? final
              : "pending";
        const seconds = durationSeconds(node, count * 31 + k);
        const started = state === "pending" ? null : ago(cursor / 60);
        const finished = terminal.includes(state)
          ? ago((cursor - seconds) / 60)
          : null;
        // Only settled steps consume time; a live step is still going.
        if (terminal.includes(state)) cursor -= seconds;
        attempts.push({
          id: crypto.randomUUID(),
          organisationId,
          runId,
          nodeId: node.id,
          activationId: "fixture",
          attempt: 1,
          idempotencyKey: `fixture:${runId}:${node.id}`,
          simulated: true,
          state,
          inputs: {},
          outputs:
            state === "succeeded"
              ? placeholderOutputs(node, { ...resources, issue: issueId })
              : null,
          failureReason:
            state === "failed" ? `${MARK} Fabricated step failure` : null,
          usage:
            node.kind === "agent" && started
              ? {
                  inputTokens: Math.round(8000 + random(count + k) * 60000),
                  outputTokens: Math.round(900 + random(count + k + 1) * 9000),
                  costUsd:
                    Math.round((0.1 + random(count + k + 2) * 2.4) * 100) / 100,
                }
              : null,
          startedAt: started,
          finishedAt: finished,
        });
      }
      const triggerId = triggerIds[j % triggerIds.length]!;
      await tx.insert(workflowRun).values({
        id: runId,
        organisationId,
        issueId,
        versionId: version.id,
        state: final,
        origin: fromTrigger
          ? {
              kind: "trigger",
              triggerId,
              eventId: crypto.randomUUID(),
              actorId: actorId as UserId,
            }
          : { kind: "manual", actorId: actorId as UserId },
        // Fabricated runs never execute, so they hold no real capacity slot.
        capacityKey: `fixture:${runId}`,
        issueVersion: 1,
        currentNodeId: live ? nodes[stop]!.id : null,
        failureReason: final === "failed" ? `${MARK} Fabricated failure` : null,
        coreVersion: CORE_VERSION,
        correlationId: runId,
        snapshot: {
          input: Object.fromEntries(
            workflowParameters(version.definition.graph).flatMap((p) => {
              const value = sampleValue(p.type, {
                ...resources,
                issue: issueId,
              });
              return value === undefined ? [] : [[p.name, value]];
            }),
          ),
          subject: { kind: "issue", id: issueId, version: 1 },
          references: [],
          agents: {},
          effectivePolicies: [],
          resources: [],
          limits: {
            budgetUsd: 10,
            timeoutSeconds: 3600,
            retryAttempts: 1,
            concurrency: 1,
            maxCausalDepth: 5,
            maxRuns: 10,
          },
        },
        createdAt: ago(startedMinutes),
        updatedAt: ago(Math.max(0, cursor / 60)),
      });
      await tx.insert(workflowNodeAttempt).values(attempts);
      const waiting = nodes[stop]!;
      if (final === "waiting_on_human" && waiting.kind === "checkpoint")
        await tx.insert(workflowCheckpoint).values({
          id: crypto.randomUUID(),
          organisationId,
          runId,
          nodeId: waiting.id,
          kind: waiting.checkpointKind,
          requiredApproverIds: [],
          resultRevision: `fixture-${runId.slice(0, 8)}`,
          guarded: {},
          prompt: `${MARK} ${waiting.prompt || "Review the result and continue."}`,
          decision: null,
          decidedBy: null,
          decidedAt: null,
        });
      count++;
    }
  }
  return count;
}
