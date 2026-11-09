import { expect, test } from "bun:test";
import { QueryClient } from "@tanstack/react-query";
import { sessionQueryKey, sessionQueryOptions } from "../src/lib/session-cache";
import type { Session } from "../src/lib/auth-client";

function session(id: string): Session {
  const now = new Date();
  return {
    user: {
      id,
      name: id,
      email: `${id}@example.com`,
      emailVerified: false,
      image: null,
      createdAt: now,
      updatedAt: now,
    },
    session: {
      id: crypto.randomUUID(),
      userId: id,
      token: "test-session",
      expiresAt: new Date(Date.now() + 60_000),
      createdAt: now,
      updatedAt: now,
      ipAddress: null,
      userAgent: null,
    },
  };
}

test("account changes cancel in-flight queries and discard previous account data", async () => {
  const cache = new QueryClient({
    defaultOptions: { queries: { retry: false } },
  });
  cache.setQueryData(sessionQueryKey, session("first"));
  cache.setQueryData(["account", "first", "workspace"], {
    organisation: "Private first workspace",
  });
  let aborted = false;
  const pending = cache
    .fetchQuery({
      queryKey: ["account", "first", "pending"],
      queryFn: ({ signal }) =>
        new Promise((_, reject) =>
          signal.addEventListener("abort", () => {
            aborted = true;
            reject(new Error("Canceled"));
          }),
        ),
    })
    .catch(() => undefined);
  const second = await cache.fetchQuery(
    sessionQueryOptions(cache, async () => session("second")),
  );
  await pending;
  expect(second?.user.id).toBe("second");
  expect(aborted).toBe(true);
  expect(cache.getQueryData(["account", "first", "workspace"])).toBeUndefined();
  expect(
    cache
      .getQueryCache()
      .findAll()
      .map((query) => query.queryKey),
  ).toEqual([sessionQueryKey]);
  cache.clear();
});

test("signed-out and failed lookups both clear private caches but remain distinct outcomes", async () => {
  const cache = new QueryClient({
    defaultOptions: { queries: { retry: false } },
  });
  cache.setQueryData(sessionQueryKey, session("first"));
  cache.setQueryData(["account", "first"], { private: true });
  await expect(
    cache.fetchQuery(
      sessionQueryOptions(cache, async () => {
        throw new Error("Session store unavailable");
      }),
    ),
  ).rejects.toThrow("Session store unavailable");
  expect(cache.getQueryData(["account", "first"])).toBeUndefined();
  expect(cache.getQueryState(sessionQueryKey)?.status).toBe("error");
  cache.setQueryData(["account", "first"], { private: true });
  expect(
    await cache.fetchQuery(sessionQueryOptions(cache, async () => null)),
  ).toBeNull();
  expect(cache.getQueryData(["account", "first"])).toBeUndefined();
  cache.clear();
});

test("refreshing the same authenticated account preserves its query cache", async () => {
  const cache = new QueryClient();
  cache.setQueryData(sessionQueryKey, session("first"));
  cache.setQueryData(["account", "first"], { private: true });
  await cache.fetchQuery(
    sessionQueryOptions(cache, async () => session("first")),
  );
  expect(cache.getQueryData(["account", "first"])).toEqual({ private: true });
  cache.clear();
});
