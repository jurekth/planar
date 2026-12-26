import "dotenv/config";
import { serve } from "@hono/node-server";
import { appOrigin } from "@newfront/api";
import { readServerEnv } from "@newfront/env/server";
import { createDatabase } from "@newfront/db";
import { createAuth } from "@newfront/auth";
import { createGoogleHealth } from "./google-health";
import { createServices } from "./services";
import { createApp } from "./app";

const env = readServerEnv(process.env);
const database = createDatabase(env.DATABASE_URL);
const google = env.GOOGLE_CLIENT_ID &&
  env.GOOGLE_CLIENT_SECRET && {
    clientId: env.GOOGLE_CLIENT_ID,
    clientSecret: env.GOOGLE_CLIENT_SECRET,
  };
const auth = createAuth(database.db, {
  baseURL: env.BETTER_AUTH_URL,
  secret: env.BETTER_AUTH_SECRET,
  trustedOrigins: [...env.CORS_ORIGIN, appOrigin],
  errorURL: env.CORS_ORIGIN[0] + "/connections",
  google: google || undefined,
});
const stripe =
  env.STRIPE_SECRET_KEY &&
  env.STRIPE_WEBHOOK_SECRET &&
  env.STRIPE_EXTRAS_PRICE_ID
    ? {
        secretKey: env.STRIPE_SECRET_KEY,
        webhookSecret: env.STRIPE_WEBHOOK_SECRET,
        priceId: env.STRIPE_EXTRAS_PRICE_ID,
        returnOrigin: env.CORS_ORIGIN[0]!,
      }
    : null;
const services = createServices(
  database.db,
  google ? createGoogleHealth(database.db, auth) : null,
  { stripe, allowLocal: env.NODE_ENV !== "production" },
);
const app = createApp({ auth, services, allowedOrigins: env.CORS_ORIGIN });

const server = serve({
  port: env.PORT,
  hostname: env.SERVER_HOST,
  fetch: app.fetch,
});
let stopping = false;
function shutdown() {
  if (stopping) return;
  stopping = true;
  server.close(() => {
    void database.close().then(() => {
      process.exitCode = 0;
    });
  });
}
process.once("SIGINT", shutdown);
process.once("SIGTERM", shutdown);
