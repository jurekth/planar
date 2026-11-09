import { expect, test } from "bun:test";
import { RepositoryIdSchema, StorageNodeIdSchema } from "@newfront/domain";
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
