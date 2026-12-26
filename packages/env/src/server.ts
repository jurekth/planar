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
      BETTER_AUTH_SECRET: z.string().min(32),
      BETTER_AUTH_URL: origin,
      CORS_ORIGIN: z
        .string()
        .min(1)
        .transform((v) => v.split(",").map((part) => part.trim()))
        .pipe(z.array(origin).min(1)),
      /** Both enable the Google Health connection. */
      GOOGLE_CLIENT_ID: z.string().optional(),
      GOOGLE_CLIENT_SECRET: z.string().optional(),
      /** All three enable Stripe checkout and portal for Optional Extras ($25/year). */
      STRIPE_SECRET_KEY: z.string().optional(),
      STRIPE_WEBHOOK_SECRET: z.string().optional(),
      STRIPE_EXTRAS_PRICE_ID: z.string().optional(),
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
  if (!env.GOOGLE_CLIENT_ID !== !env.GOOGLE_CLIENT_SECRET)
    throw new Error("Set both GOOGLE_CLIENT_ID and GOOGLE_CLIENT_SECRET");
  const stripeVars = [
    env.STRIPE_SECRET_KEY,
    env.STRIPE_WEBHOOK_SECRET,
    env.STRIPE_EXTRAS_PRICE_ID,
  ];
  if (stripeVars.some(Boolean) && !stripeVars.every(Boolean))
    throw new Error(
      "Set STRIPE_SECRET_KEY, STRIPE_WEBHOOK_SECRET and STRIPE_EXTRAS_PRICE_ID together",
    );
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
