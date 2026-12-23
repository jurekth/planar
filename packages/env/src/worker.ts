import { createEnv } from "@t3-oss/env-core";
import { z } from "zod";

/**
 * Worker configuration. Only implemented adapters are accepted: opencode
 * agents, CI runners and live notifiers arrive in later stages of
 * docs/execution-plan.md, and choosing them before then is a startup error
 * rather than a silent fallback.
 */
export function readWorkerEnv(runtimeEnv: NodeJS.ProcessEnv) {
  const env = createEnv({
    server: {
      NODE_ENV: z
        .enum(["development", "test", "production"])
        .default("development"),
      DATABASE_URL: z
        .url()
        .refine(
          (value) =>
            ["postgres:", "postgresql:"].includes(new URL(value).protocol),
          "Use a PostgreSQL connection URL",
        ),
      EXECUTION_ENGINE: z.enum(["disabled", "temporal"]).default("disabled"),
      TEMPORAL_ADDRESS: z.string().min(1).optional(),
      TEMPORAL_NAMESPACE: z.string().min(1).default("default"),
      TEMPORAL_TASK_QUEUE: z.string().min(1).default("ayumi-runs"),
      AGENT_RUNTIME: z.enum(["scripted"]).default("scripted"),
      SCRIPTED_AGENT_MODE: z.enum(["fixture", "manual"]).default("fixture"),
      /** Optional JSON file of typed fixtures keyed by agent or agent:step. */
      SCRIPTED_AGENT_FIXTURES: z.string().min(1).optional(),
      CI_RUNNER: z.enum(["none"]).default("none"),
      NOTIFIER: z.enum(["log"]).default("log"),
      WEBHOOKS: z.enum(["log"]).default("log"),
      /** Temporal Web UI, linked from the dev run view. */
      TEMPORAL_UI_URL: z.url().default("http://127.0.0.1:8233"),
    },
    runtimeEnv,
    emptyStringAsUndefined: true,
    onValidationError: (issues) => {
      throw new Error(
        "Invalid worker environment: " +
          issues
            .map((issue) => `${issue.path?.join(".")}: ${issue.message}`)
            .join("; "),
      );
    },
  });
  if (env.EXECUTION_ENGINE === "temporal" && !env.TEMPORAL_ADDRESS)
    throw new Error("EXECUTION_ENGINE=temporal requires TEMPORAL_ADDRESS");
  if (
    env.NODE_ENV === "production" &&
    (env.AGENT_RUNTIME === "scripted" ||
      env.NOTIFIER === "log" ||
      env.WEBHOOKS === "log")
  )
    throw new Error(
      "Simulated adapters (scripted agents, log notifier and webhooks) are refused in production",
    );
  return env;
}
export type WorkerEnv = ReturnType<typeof readWorkerEnv>;
