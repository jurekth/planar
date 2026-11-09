import { strict as assert } from "node:assert";
import { availablePort, type StorageEnvironment } from "./git-storage";
import { createORPCClient } from "@orpc/client";
import { RPCLink } from "@orpc/client/fetch";
import type { AppRouterClient } from "../src/implement";

export async function verifyServerRuntime(
  runtime: string,
  databaseUrl: string,
  storage: StorageEnvironment,
) {
  const port = await availablePort();
  const origin = `http://127.0.0.1:${port}`;
  const child = Bun.spawn([runtime, "dist/index.mjs"], {
    cwd: new URL("../", import.meta.url).pathname,
    env: {
      ...process.env,
      ...storage,
      NODE_ENV: "test",
      PORT: String(port),
      SERVER_HOST: "127.0.0.1",
      DATABASE_URL: databaseUrl,
      BETTER_AUTH_URL: origin,
      CORS_ORIGIN: origin,
      BETTER_AUTH_SECRET: "runtime-test-only-secret-at-least-32-characters",
    },
    stdout: "inherit",
    stderr: "inherit",
  });
  try {
    let ready = false;
    for (let attempt = 0; attempt < 100; attempt++) {
      if (child.exitCode !== null)
        throw new Error(
          `${runtime} server exited before becoming ready (${child.exitCode})`,
        );
      try {
        ready = (await fetch(`${origin}/health`)).ok;
      } catch {
        /* Startup has not bound the socket yet. */
      }
      if (ready) break;
      await Bun.sleep(50);
    }
    assert(ready, `${runtime} server did not become ready`);
    const email = `${crypto.randomUUID()}@example.com`;
    const signup = await fetch(`${origin}/api/auth/sign-up/email`, {
      method: "POST",
      headers: { Origin: origin, "Content-Type": "application/json" },
      body: JSON.stringify({
        name: "Runtime test",
        email,
        password: "runtime-test-password",
      }),
    });
    assert.equal(signup.status, 200, `${runtime} sign-up failed`);
    const cookie = signup.headers
      .getSetCookie()
      .map((value) => value.split(";", 1)[0])
      .join("; ");
    const client: AppRouterClient = createORPCClient(
      new RPCLink({
        url: `${origin}/rpc`,
        fetch: (request, options) => {
          const headers = new Headers(request.headers);
          headers.set("Origin", origin);
          headers.set("cookie", cookie);
          return fetch(new Request(request, { ...options, headers }));
        },
      }),
    );
    assert.equal((await client.workspaces.bootstrap()).identity.email, email);
    const request = {
      idempotencyKey: crypto.randomUUID(),
      organisationName: "Runtime test",
      teamName: "Engineering",
    };
    const workspace = await client.workspaces.create(request);
    assert.deepEqual(await client.workspaces.create(request), workspace);
    assert.equal(
      (await client.workspaces.bootstrap()).memberships[0]?.organisation.id,
      workspace.organisation.id,
    );
    const repoRequest = {
      teamId: workspace.teams[0]!.id,
      name: "runtime-repository",
      description: "Runtime integration",
      idempotencyKey: crypto.randomUUID(),
    };
    const repo = await client.repositories.create(repoRequest);
    assert.equal(repo.status, "ready");
    assert.deepEqual(await client.repositories.create(repoRequest), repo);
    assert.deepEqual(
      (
        await client.repositories.list({
          organisationId: workspace.organisation.id,
        })
      ).items,
      [repo],
    );
    const logout = await fetch(`${origin}/api/auth/sign-out`, {
      method: "POST",
      headers: { Origin: origin, cookie, "Content-Type": "application/json" },
      body: "{}",
    });
    assert.equal(logout.status, 200);
    await assert.rejects(client.workspaces.bootstrap(), {
      code: "UNAUTHORIZED",
    });
    console.log(
      `Runtime HTTP auth/workspace/repository/retry/logout passed: ${runtime}`,
    );
  } finally {
    child.kill("SIGTERM");
    let timer: ReturnType<typeof setTimeout> | undefined;
    try {
      await Promise.race([
        child.exited,
        new Promise<never>((_, reject) => {
          timer = setTimeout(
            () => reject(new Error(`${runtime} shutdown timed out`)),
            5_000,
          );
        }),
      ]);
    } catch (error) {
      child.kill("SIGKILL");
      await child.exited;
      throw error;
    } finally {
      clearTimeout(timer);
    }
  }
}
