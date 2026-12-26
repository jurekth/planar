import { Hono } from "hono";
import { cors } from "hono/cors";
import { RPCHandler } from "@orpc/server/fetch";
import { appOrigin } from "@newfront/api";
import type { Auth } from "@newfront/auth";
import type { Services } from "./services";
import { createContext } from "./context";
import { appRouter } from "./implement";

export function createApp({
  auth,
  services,
  allowedOrigins,
}: {
  auth: Auth;
  services: Services;
  allowedOrigins: string[];
}) {
  const app = new Hono();
  app.use(
    "/*",
    cors({
      origin: (origin) =>
        allowedOrigins.includes(origin) ? origin : undefined,
      allowMethods: ["GET", "POST", "OPTIONS"],
      allowHeaders: ["Content-Type", "Authorization"],
      credentials: true,
    }),
  );
  app.on(["POST", "GET"], "/api/auth/*", (c) => auth.handler(c.req.raw));
  app.post("/api/billing/webhook", async (c) => {
    const rawBody = await c.req.text();
    const result = await services.handleStripeWebhook(
      rawBody,
      c.req.header("stripe-signature"),
    );
    if (result === "unavailable")
      return c.json({ error: "Not configured" }, 503);
    if (result === "invalid-signature")
      return c.json({ error: "Invalid signature" }, 400);
    return c.json({ received: true });
  });
  const rpc = new RPCHandler(appRouter);
  app.use("/rpc/*", async (c, next) => {
    c.header("Cache-Control", "no-store");
    if (!["GET", "POST", "OPTIONS"].includes(c.req.method))
      return c.json({ error: "Method not allowed" }, 405);
    // Cookie-authenticated product commands are not exempt from CSRF checks.
    // SameSite cookies alone are insufficient for a hostile sibling origin.
    if (!["GET", "HEAD", "OPTIONS"].includes(c.req.method)) {
      // Browsers always send Origin here, and CORS keeps other sites from
      // sending expo-origin, so only the phone app can pass without one.
      const origin = c.req.header("Origin");
      const allowed = origin
        ? allowedOrigins.includes(origin)
        : c.req.header("expo-origin") === appOrigin;
      if (!allowed) return c.json({ error: "Forbidden origin" }, 403);
    }
    const context = await createContext(auth, services, c.req.raw.headers);
    const result = await rpc.handle(c.req.raw, { prefix: "/rpc", context });
    if (result.matched) return result.response;
    await next();
  });
  app.get("/health", (c) => c.json({ status: "ok" }));
  app.onError((error, c) => {
    console.error("Request failed", { errorType: error.name });
    return c.json({ error: "Internal server error" }, 500);
  });
  return app;
}
