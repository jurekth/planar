import { timingSafeEqual } from "node:crypto";
import { Hono } from "hono";
import { bodyLimit } from "hono/body-limit";
import {
  ensureRepositoryInput,
  readRepositoryInput,
  GitReadError,
  type GitStorage,
  type GitHttpStorage,
  gitHttpAddressSchema,
  GIT_HTTP_REQUEST_LIMIT,
  initializeRepositoryInput,
  integrateRepositoryInput,
  type GitIntegrator,
} from "@newfront/git";

export function createStorageApp(
  storage: GitStorage & GitHttpStorage & GitIntegrator,
  token: string,
) {
  if (token.length < 32)
    throw new Error("Storage token must have at least 32 characters");
  const expected = Buffer.from(`Bearer ${token}`);
  const app = new Hono();
  app.get("/health", (c) => c.json({ status: "ok" }));
  app.use("/internal/*", async (c, next) => {
    const actual = Buffer.from(c.req.header("Authorization") ?? "");
    if (actual.length !== expected.length || !timingSafeEqual(actual, expected))
      return c.json({ error: "Unauthorized" }, 401);
    c.header("Cache-Control", "no-store");
    await next();
  });
  app.use(
    "/internal/repositories/:operation",
    bodyLimit({
      maxSize: 4096,
      onError: (c) => c.text("Payload too large", 413),
    }),
  );
  app.use(
    "/internal/repositories/http/*",
    bodyLimit({
      maxSize: GIT_HTTP_REQUEST_LIMIT,
      onError: (c) => c.text("Payload too large", 413),
    }),
  );
  app.post(
    "/internal/repositories/http/:nodeId/:repoId/:operation",
    async (c) => {
      const input = gitHttpAddressSchema.safeParse({
        ...c.req.param(),
        access: c.req.header("X-Ayumi-Git-Access"),
        encoding: c.req.header("X-Ayumi-Git-Encoding"),
        protocol: c.req.header("X-Ayumi-Git-Protocol"),
      });
      if (!input.success)
        return c.json({ error: "Invalid Git HTTP request" }, 400);
      if (input.data.nodeId !== storage.nodeId)
        return c.json({ error: "Wrong storage node" }, 409);
      const result = await storage.httpRepository(input.data.repoId, {
        operation: input.data.operation,
        access: input.data.access,
        encoding: input.data.encoding,
        protocol: input.data.protocol,
        body: new Uint8Array(await c.req.arrayBuffer()),
      });
      return new Response(result.body, {
        status: result.status,
        headers: {
          "Content-Type": result.contentType,
          "Cache-Control": "no-store",
          "X-Ayumi-Repository-Id": input.data.repoId,
          "X-Ayumi-Storage-Node-Id": storage.nodeId,
          "X-Ayumi-Git-Operation": input.data.operation,
        },
      });
    },
  );
  app.post("/internal/repositories/ensure", async (c) => {
    const input = ensureRepositoryInput.safeParse(
      await c.req.json().catch(() => null),
    );
    if (!input.success)
      return c.json({ error: "Invalid repository request" }, 400);
    if (input.data.nodeId !== storage.nodeId)
      return c.json({ error: "Wrong storage node" }, 409);
    return c.json(await storage.ensureRepository(input.data.repoId));
  });
  app.post("/internal/repositories/integrate", async (c) => {
    const input = integrateRepositoryInput.safeParse(
      await c.req.json().catch(() => null),
    );
    if (!input.success)
      return c.json({ error: "Invalid repository integration" }, 400);
    if (input.data.nodeId !== storage.nodeId)
      return c.json({ error: "Wrong storage node" }, 409);
    return c.json(await storage.integrateRepository(input.data));
  });
  app.post("/internal/repositories/initialize", async (c) => {
    const input = initializeRepositoryInput.safeParse(
      await c.req.json().catch(() => null),
    );
    if (!input.success)
      return c.json({ error: "Invalid repository initialisation" }, 400);
    if (input.data.nodeId !== storage.nodeId)
      return c.json({ error: "Wrong storage node" }, 409);
    return c.json(await storage.initializeRepository(input.data));
  });
  app.post("/internal/repositories/read", async (c) => {
    const input = readRepositoryInput.safeParse(
      await c.req.json().catch(() => null),
    );
    if (!input.success)
      return c.json({ error: "Invalid repository read" }, 400);
    if (input.data.nodeId !== storage.nodeId)
      return c.json({ error: "Wrong storage node" }, 409);
    try {
      return c.json({
        repoId: input.data.repoId,
        nodeId: storage.nodeId,
        result: await storage.readRepository(
          input.data.repoId,
          input.data.query,
        ),
      });
    } catch (error) {
      if (error instanceof GitReadError)
        return c.json({ code: error.code }, 422);
      throw error;
    }
  });
  app.onError((error, c) => {
    console.error("Git storage operation failed", { errorType: error.name });
    return c.json({ error: "Storage operation failed" }, 500);
  });
  return app;
}
