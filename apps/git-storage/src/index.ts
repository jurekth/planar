import "dotenv/config";
import { serve } from "@hono/node-server";
import { z } from "zod";
import { StorageNodeIdSchema } from "@newfront/domain";
import { NativeGitStorage } from "./native";
import { createStorageApp } from "./app";

const config = z
  .object({
    GIT_STORAGE_ROOT: z.string().min(1),
    GIT_STORAGE_NODE_ID: StorageNodeIdSchema,
    GIT_STORAGE_TOKEN: z.string().min(32),
    GIT_STORAGE_PORT: z.coerce.number().int().min(1).max(65535).default(3002),
  })
  .parse(process.env);
const storage = await NativeGitStorage.open(
  config.GIT_STORAGE_ROOT,
  config.GIT_STORAGE_NODE_ID,
);
const app = createStorageApp(storage, config.GIT_STORAGE_TOKEN);
const server = serve({
  port: config.GIT_STORAGE_PORT,
  hostname: "127.0.0.1",
  fetch: app.fetch,
});
const shutdown = () =>
  server.close(() => {
    void storage.close();
  });
process.once("SIGINT", shutdown);
process.once("SIGTERM", shutdown);
