// Opt-in development fixtures for CI/CD, called from seed-dev.ts.
//
// Pipelines, environments and runs are labelled "[dev fixture]". The runs are
// FABRICATED (origin kind "fixture"): nothing executed. They exist so the UI can be
// reviewed with history in it. Re-running replaces the previous fixtures.
import { and, eq, sql } from "drizzle-orm";
import type { Transaction } from "@newfront/db";
import {
  cicdConfiguration,
  cicdRun,
  cicdStepRun,
} from "@newfront/db/schema/cicd";
import { repository } from "@newfront/db/schema/repository";
import {
  RepositoryIdSchema,
  type CiCdDefinition,
  type RunState,
} from "@newfront/domain";

const MARK = "[dev fixture]";
type Pipeline = Extract<CiCdDefinition, { kind: "pipeline" }>;

export async function seedCicd(
  tx: Transaction,
  ctx: { organisationId: string },
) {
  const { organisationId } = ctx;
  // Runs and step runs cascade from their pipeline.
  await tx
    .delete(cicdConfiguration)
    .where(
      and(
        eq(cicdConfiguration.organisationId, organisationId),
        sql`${cicdConfiguration.definition}->>'name' like ${`% ${MARK}`}`,
      ),
    );

  const repositories = await tx
    .select()
    .from(repository)
    .where(eq(repository.organisationId, organisationId))
    .limit(2);
  if (!repositories.length)
    return "no repository: add one in the app, then re-run the seed";

  const environments = await Promise.all(
    [
      ["Staging", "Preview builds for review"],
      ["Production", "Customer-facing release"],
    ].map(async ([name, description]) => {
      const id = crypto.randomUUID();
      await tx.insert(cicdConfiguration).values({
        id,
        organisationId,
        definition: {
          kind: "environment",
          name: `${name} ${MARK}`,
          description: description!,
        },
      });
      return { id, name: name! };
    }),
  );

  const command = (name: string, kind: "build" | "check", cmd: string) => ({
    id: crypto.randomUUID(),
    kind,
    name,
    command: cmd,
    timeoutSeconds: 600,
  });
  const deploy = (name: string, environmentId: string) => ({
    id: crypto.randomUUID(),
    kind: "deploy" as const,
    name,
    environmentId,
  });
  const specs: { name: string; description: string; pipeline: Pipeline }[] = [
    {
      name: "Build and deploy",
      description: "Typecheck, build and ship to staging",
      pipeline: {
        kind: "pipeline",
        name: `Build and deploy ${MARK}`,
        description: "Typecheck, build and ship to staging",
        repositoryId: RepositoryIdSchema.parse(repositories[0]!.id),
        steps: [
          command("Typecheck", "check", "bun run check-types"),
          command("Build", "build", "bun run build"),
          deploy("Deploy to staging", environments[0]!.id),
        ],
      },
    },
    {
      name: "Release",
      description: "Lint, test and publish to production",
      pipeline: {
        kind: "pipeline",
        name: `Release ${MARK}`,
        description: "Lint, test and publish to production",
        repositoryId: RepositoryIdSchema.parse(
          (repositories[1] ?? repositories[0]!).id,
        ),
        steps: [
          command("Lint", "check", "bun run lint"),
          command("Test", "check", "bun run test"),
          command("Build", "build", "bun run build"),
          deploy("Deploy to production", environments[1]!.id),
        ],
      },
    },
  ];

  // Oldest to newest, per pipeline. Each entry is the run's outcome; steps after
  // a failure are skipped, steps of a pending run have not started.
  const histories: RunState[][] = [
    [
      "succeeded",
      "succeeded",
      "failed",
      "succeeded",
      "succeeded",
      "canceled",
      "succeeded",
      "failed",
      "failed",
      "succeeded",
      "succeeded",
      "running",
    ],
    ["succeeded", "succeeded", "failed", "succeeded", "waiting_on_human"],
  ];

  let runs = 0;
  for (const [index, spec] of specs.entries()) {
    const pipelineId = crypto.randomUUID();
    await tx.insert(cicdConfiguration).values({
      id: pipelineId,
      organisationId,
      definition: spec.pipeline,
    });
    const history = histories[index]!;
    for (const [position, outcome] of history.entries()) {
      const age = history.length - position;
      const created = new Date(Date.now() - age * 3.5 * 3_600_000);
      const open = outcome === "running" || outcome === "waiting_on_human";
      const duration = (90 + ((position * 37) % 140)) * 1000;
      const stepCount = spec.pipeline.steps.length;
      const failedAt =
        outcome === "failed" ? Math.min(1 + (position % 2), stepCount - 1) : -1;
      const activeAt = open ? stepCount - 1 : -1;
      const runId = crypto.randomUUID();
      await tx.insert(cicdRun).values({
        id: runId,
        organisationId,
        pipelineId,
        state: outcome,
        origin: { kind: "fixture" },
        commitId: crypto
          .randomUUID()
          .replaceAll("-", "")
          .padEnd(40, "0")
          .slice(0, 40),
        createdAt: created,
        startedAt: new Date(created.getTime() + 2000),
        finishedAt: open ? null : new Date(created.getTime() + duration),
      });
      await tx.insert(cicdStepRun).values(
        spec.pipeline.steps.map((step, stepPosition) => {
          let state: RunState = "succeeded";
          if (outcome === "canceled")
            state = stepPosition === 0 ? "succeeded" : "canceled";
          else if (failedAt >= 0)
            state =
              stepPosition < failedAt
                ? "succeeded"
                : stepPosition === failedAt
                  ? "failed"
                  : "skipped";
          else if (activeAt >= 0)
            state =
              stepPosition < activeAt
                ? "succeeded"
                : stepPosition === activeAt
                  ? outcome
                  : "pending";
          const started =
            state !== "pending" && state !== "skipped" && state !== "canceled";
          const begin =
            created.getTime() + 2000 + (duration / stepCount) * stepPosition;
          return {
            id: crypto.randomUUID(),
            runId,
            stepId: step.id,
            stepName: step.name,
            position: stepPosition,
            state,
            startedAt: started ? new Date(begin) : null,
            finishedAt:
              started && state !== "running" && state !== "waiting_on_human"
                ? new Date(begin + duration / stepCount)
                : null,
          };
        }),
      );
      runs++;
    }
  }
  return `${specs.length} pipelines, ${environments.length} environments, ${runs} fabricated runs`;
}
