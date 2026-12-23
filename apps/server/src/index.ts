import "dotenv/config";
import { serve } from "@hono/node-server";
import { readServerEnv } from "@newfront/env/server";
import { createDatabase } from "@newfront/db";
import { createAuth } from "@newfront/auth";
import { createServices } from "./services";
import { GitStorageClient } from "@newfront/git";
import { createApp } from "./app";

const env = readServerEnv(process.env);
const database = createDatabase(env.DATABASE_URL);
const auth = createAuth(database.db, {
  baseURL: env.BETTER_AUTH_URL,
  secret: env.BETTER_AUTH_SECRET,
  trustedOrigins: env.CORS_ORIGIN,
});
const storage = new GitStorageClient(
  env.GIT_STORAGE_URL,
  env.GIT_STORAGE_TOKEN,
  env.GIT_STORAGE_NODE_ID,
);
const services = createServices(database.db, storage, {
  engine: env.EXECUTION_ENGINE,
  production: env.NODE_ENV === "production",
});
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
