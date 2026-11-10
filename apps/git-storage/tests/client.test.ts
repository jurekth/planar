import { expect, test } from "bun:test";
import {
  RepositoryIdSchema,
  StorageNodeIdSchema,
  GitOperationIdSchema,
  CommitIdSchema,
} from "@newfront/domain";
import { GitStorageClient, GitStorageError } from "@newfront/git";

test("private client rejects failed, malformed and misplaced storage acknowledgements", async () => {
  const repoId = RepositoryIdSchema.parse(crypto.randomUUID());
  const nodeId = StorageNodeIdSchema.parse(crypto.randomUUID());
  const token = "private-client-test-token-at-least-32-characters";
  const expected = { repoId, nodeId, defaultBranch: "main" as const };
  let body: unknown = expected;
  let status = 200;
  const requests: unknown[] = [];
  const server = Bun.serve({
    hostname: "127.0.0.1",
    port: 0,
    async fetch(request) {
      expect(request.headers.get("Authorization")).toBe(`Bearer ${token}`);
      requests.push(await request.json());
      return Response.json(body, { status });
    },
  });
  try {
    const client = new GitStorageClient(server.url.origin, token, nodeId);
    expect(await client.ensureRepository(repoId)).toEqual(expected);
    expect(requests[0]).toEqual({ repoId, nodeId });
    for (const wrong of [
      { ...expected, repoId: crypto.randomUUID() },
      { ...expected, nodeId: crypto.randomUUID() },
      { repoId, nodeId, defaultBranch: "unexpected" },
      { success: true },
    ]) {
      body = wrong;
      await expect(client.ensureRepository(repoId)).rejects.toBeInstanceOf(
        GitStorageError,
      );
    }
    status = 503;
    body = { repoId, nodeId, defaultBranch: "main" };
    await expect(client.ensureRepository(repoId)).rejects.toBeInstanceOf(
      GitStorageError,
    );
  } finally {
    await server.stop(true);
  }
});

test("initialisation acknowledgements bind the operation and complete intent", async () => {
  const input = {
    repoId: RepositoryIdSchema.parse(crypto.randomUUID()),
    nodeId: StorageNodeIdSchema.parse(crypto.randomUUID()),
    operationId: GitOperationIdSchema.parse(crypto.randomUUID()),
    template: "bun-typescript-v1" as const,
    requestedAt: new Date().toISOString(),
  };
  const expected = {
    ...input,
    outcome: {
      status: "applied" as const,
      commitId: CommitIdSchema.parse("a".repeat(40)),
    },
  };
  let body: unknown = expected;
  const server = Bun.serve({
    hostname: "127.0.0.1",
    port: 0,
    fetch: () => Response.json(body),
  });
  try {
    const client = new GitStorageClient(
      server.url.origin,
      crypto.randomUUID() + crypto.randomUUID(),
      input.nodeId,
    );
    expect(await client.initializeRepository(input)).toEqual(expected);
    for (const wrong of [
      { ...expected, repoId: crypto.randomUUID() },
      { ...expected, operationId: crypto.randomUUID() },
      { ...expected, nodeId: crypto.randomUUID() },
      { ...expected, template: "another-template" },
      { ...expected, requestedAt: new Date(Date.now() + 1000).toISOString() },
      { ...expected, outcome: { status: "pending" } },
    ]) {
      body = wrong;
      await expect(client.initializeRepository(input)).rejects.toBeInstanceOf(
        GitStorageError,
      );
    }
  } finally {
    await server.stop(true);
  }
});

test("private HTTP client binds binary responses to repository, node and operation", async () => {
  const repoId = RepositoryIdSchema.parse(crypto.randomUUID());
  const nodeId = StorageNodeIdSchema.parse(crypto.randomUUID());
  const token = crypto.randomUUID() + crypto.randomUUID();
  const correct = {
    "Content-Type": "application/x-git-upload-pack-advertisement",
    "X-Ayumi-Repository-Id": repoId,
    "X-Ayumi-Storage-Node-Id": nodeId,
    "X-Ayumi-Git-Operation": "advertise-upload",
  };
  let headers: Record<string, string> = correct;
  const server = Bun.serve({
    hostname: "127.0.0.1",
    port: 0,
    async fetch(request) {
      expect(request.headers.get("Authorization")).toBe(`Bearer ${token}`);
      expect(request.headers.get("X-Ayumi-Git-Access")).toBe("read");
      expect((await request.arrayBuffer()).byteLength).toBe(0);
      return new Response(new Uint8Array([0, 1, 255]), { headers });
    },
  });
  try {
    const client = new GitStorageClient(server.url.origin, token, nodeId);
    const request = {
      operation: "advertise-upload" as const,
      access: "read" as const,
      body: new Uint8Array(),
    };
    expect(
      Array.from((await client.httpRepository(repoId, request)).body),
    ).toEqual([0, 1, 255]);
    for (const wrong of [
      { ...correct, "X-Ayumi-Repository-Id": crypto.randomUUID() },
      { ...correct, "X-Ayumi-Storage-Node-Id": crypto.randomUUID() },
      { ...correct, "X-Ayumi-Git-Operation": "receive" },
      { "Content-Type": "application/x-git-upload-pack-advertisement" },
    ]) {
      headers = wrong;
      await expect(
        client.httpRepository(repoId, request),
      ).rejects.toBeInstanceOf(GitStorageError);
    }
  } finally {
    await server.stop(true);
  }
});
