import { StorageNodeIdSchema } from "@newfront/domain";
import { createEnv } from "@t3-oss/env-core";
import { z } from "zod";

const origin = z.url().refine((value) => {
  const url = new URL(value);
  return ["http:", "https:"].includes(url.protocol) && url.origin === value;
}, "Use an HTTP(S) origin without a path, credentials or trailing slash");

export function readServerEnv(runtimeEnv: NodeJS.ProcessEnv) {
  const env = createEnv({
    server: {
      NODE_ENV: z
        .enum(["development", "test", "production"])
        .default("development"),
      SERVER_HOST: z.string().min(1).default("127.0.0.1"),
      PORT: z.coerce.number().int().min(1).max(65535).default(3000),
      DATABASE_URL: z
        .url()
        .refine(
          (value) =>
            ["postgres:", "postgresql:"].includes(new URL(value).protocol),
          "Use a PostgreSQL connection URL",
        ),
      GIT_STORAGE_URL: origin,
      GIT_STORAGE_NODE_ID: StorageNodeIdSchema,
      GIT_STORAGE_TOKEN: z.string().min(32),
      BETTER_AUTH_SECRET: z.string().min(32),
      BETTER_AUTH_URL: origin,
      /** `disabled` answers execution commands with typed unavailable results. */
      EXECUTION_ENGINE: z.enum(["disabled", "temporal"]).default("disabled"),
      CORS_ORIGIN: z
        .string()
        .min(1)
        .transform((v) => v.split(",").map((part) => part.trim()))
        .pipe(z.array(origin).min(1)),
    },
    runtimeEnv,
    emptyStringAsUndefined: true,
    onValidationError: (issues) => {
      throw new Error(
        "Invalid server environment: " +
          issues
            .map((issue) => `${issue.path?.join(".")}: ${issue.message}`)
            .join("; "),
      );
    },
  });
  if (
    env.NODE_ENV === "production" &&
    [env.BETTER_AUTH_URL, ...env.CORS_ORIGIN].some(
      (value) => !value.startsWith("https://"),
    )
  ) {
    throw new Error("Production auth and browser origins must use HTTPS");
  }
  return env;
}
