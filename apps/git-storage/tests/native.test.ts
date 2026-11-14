import { afterEach, expect, test } from "bun:test";
import {
  mkdtemp,
  readFile,
  readdir,
  rm,
  symlink,
  mkdir,
  chmod,
  writeFile,
} from "node:fs/promises";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { promisify } from "node:util";
import { execFile } from "node:child_process";
import {
  RepositoryIdSchema,
  StorageNodeIdSchema,
  GitOperationIdSchema,
  CommitIdSchema,
} from "@newfront/domain";
import { NativeGitStorage } from "../src/native";
import { createStorageApp } from "../src/app";
import { initializeRepository as initializeNative } from "../src/initialize";
const exec = promisify(execFile);
const roots: string[] = [];
const stores: NativeGitStorage[] = [];
afterEach(async () => {
  await Promise.all(stores.splice(0).map((store) => store.close()));
  await Promise.all(
    roots.splice(0).map((root) => rm(root, { recursive: true, force: true })),
  );
});
async function fixture() {
  const root = await mkdtemp(join(tmpdir(), "ayumi-native-git-"));
  roots.push(root);
  const nodeId = StorageNodeIdSchema.parse(crypto.randomUUID());
  const storage = await NativeGitStorage.open(root, nodeId);
  stores.push(storage);
  return { root, nodeId, storage };
}

test("concurrent ensure creates one private bare repository with no template hooks", async () => {
  const { root, nodeId, storage } = await fixture();
  const id = RepositoryIdSchema.parse(crypto.randomUUID());
  const values = await Promise.all(
    Array.from({ length: 10 }, () => storage.ensureRepository(id)),
  );
  expect(
    values.every((value) => value.repoId === id && value.nodeId === nodeId),
  ).toBe(true);
  expect(await storage.ensureRepository(id.toUpperCase() as typeof id)).toEqual(
    values[0]!,
  );
  const path = join(root, id.slice(0, 2), `${id}.git`);
  expect(
    (
      await exec("git", [
        "--git-dir",
        path,
        "rev-parse",
        "--is-bare-repository",
      ])
    ).stdout.trim(),
  ).toBe("true");
  expect((await readFile(join(path, "HEAD"), "utf8")).trim()).toBe(
    "ref: refs/heads/main",
  );
  expect(
    (
      await exec("git", [
        "--git-dir",
        path,
        "config",
        "--local",
        "--get",
        "core.hooksPath",
      ])
    ).stdout.trim(),
  ).toStartWith(join(root, ".trusted-hooks-"));
  expect(await readdir(join(root, id.slice(0, 2)))).toEqual([`${id}.git`]);
  await expect(NativeGitStorage.open(root, nodeId)).rejects.toThrow(
    "already has a writer",
  );
  await storage.close();
  const reopened = await NativeGitStorage.open(root, nodeId);
  stores.push(reopened);
  expect(await reopened.ensureRepository(id)).toEqual({
    repoId: id,
    nodeId,
    defaultBranch: "main",
  });
});

test("invalid IDs, symlinks, shared directories and wrong node ownership are rejected", async () => {
  const { root, storage } = await fixture();
  expect(() => storage.ensureRepository("../../outside" as never)).toThrow();
  const wrongNodeRoot = await mkdtemp(join(tmpdir(), "ayumi-wrong-node-"));
  roots.push(wrongNodeRoot);
  const first = await NativeGitStorage.open(wrongNodeRoot, storage.nodeId);
  await first.close();
  await expect(
    NativeGitStorage.open(
      wrongNodeRoot,
      StorageNodeIdSchema.parse(crypto.randomUUID()),
    ),
  ).rejects.toThrow("another node");
  const shared = await mkdtemp(join(tmpdir(), "ayumi-shared-git-"));
  roots.push(shared);
  await chmod(shared, 0o755);
  await expect(NativeGitStorage.open(shared, storage.nodeId)).rejects.toThrow(
    "private",
  );
  const outside = await mkdtemp(join(tmpdir(), "ayumi-outside-git-"));
  roots.push(outside);
  const id = RepositoryIdSchema.parse(crypto.randomUUID());
  const shard = join(root, id.slice(0, 2));
  await mkdir(shard, { mode: 0o700 });
  await symlink(outside, join(shard, `${id}.git`));
  await expect(storage.ensureRepository(id)).rejects.toThrow("private");
  expect(await readdir(outside)).toEqual([]);
});

test("internal transport authenticates before provisioning and pins storage placement", async () => {
  const { root, storage } = await fixture();
  const token = "storage-test-token-at-least-32-characters";
  const app = createStorageApp(storage, token);
  const repoId = RepositoryIdSchema.parse(crypto.randomUUID());
  const request = (auth: string, body: unknown) =>
    app.request("/internal/repositories/ensure", {
      method: "POST",
      headers: { Authorization: auth, "Content-Type": "application/json" },
      body: JSON.stringify(body),
    });
  expect(
    (await request("Bearer wrong", { repoId, nodeId: storage.nodeId })).status,
  ).toBe(401);
  expect(
    (await request(`Bearer ${token}`, { repoId, nodeId: crypto.randomUUID() }))
      .status,
  ).toBe(409);
  expect(
    (await readdir(root)).filter((name) => !name.startsWith(".trusted-hooks-")),
  ).toEqual([".node-id", ".writer-lock"]);
  expect(
    (
      await request(`Bearer ${token}`, {
        repoId: "../../outside",
        nodeId: storage.nodeId,
      })
    ).status,
  ).toBe(400);
  const result = await request(`Bearer ${token}`, {
    repoId,
    nodeId: storage.nodeId,
  });
  expect(result.status).toBe(200);
  expect(await result.json()).toEqual({
    repoId,
    nodeId: storage.nodeId,
    defaultBranch: "main",
  });
});

test("restart removes unpublished staging directories and rejects a corrupt repository", async () => {
  const { root, nodeId, storage } = await fixture();
  const id = RepositoryIdSchema.parse(crypto.randomUUID());
  await storage.ensureRepository(id);
  const shard = join(root, id.slice(0, 2));
  const abandoned = join(shard, ".initializing-abandoned");
  await mkdir(abandoned, { mode: 0o700 });
  await writeFile(join(abandoned, "partial"), "Unpublished data");
  await storage.close();
  const reopened = await NativeGitStorage.open(root, nodeId);
  stores.push(reopened);
  expect(await readdir(shard)).toEqual([`${id}.git`]);
  await writeFile(
    join(shard, `${id}.git`, "HEAD"),
    "ref: refs/heads/unexpected\n",
  );
  await expect(reopened.ensureRepository(id)).rejects.toThrow(
    "creation contract",
  );
});

test("template initialisation persists one commit and a replayable receipt across restart", async () => {
  const { root, nodeId, storage } = await fixture();
  const repoId = RepositoryIdSchema.parse(crypto.randomUUID());
  await storage.ensureRepository(repoId);
  const input = {
    repoId,
    nodeId,
    operationId: GitOperationIdSchema.parse(crypto.randomUUID()),
    template: "bun-typescript-v1" as const,
    requestedAt: new Date().toISOString(),
  };
  const result = await storage.initializeRepository(input);
  expect(result.outcome.status).toBe("applied");
  if (result.outcome.status !== "applied")
    throw new Error("Template was not initialised");
  expect(
    await storage.readRepository(repoId, {
      kind: "file",
      commitId: result.outcome.commitId,
      path: "src/app.ts",
    }),
  ).toMatchObject({
    kind: "file",
    content: {
      kind: "text",
      text: expect.stringContaining("export function handleRequest"),
    },
  });
  await expect(
    storage.initializeRepository({
      ...input,
      requestedAt: new Date(Date.now() + 1000).toISOString(),
    }),
  ).rejects.toThrow("different intent");
  await storage.close();
  const reopened = await NativeGitStorage.open(root, nodeId);
  stores.push(reopened);
  expect(await reopened.initializeRepository(input)).toEqual(result);
  expect(await reopened.readRepository(repoId, { kind: "summary" })).toEqual({
    kind: "summary",
    branches: [{ name: "main", commitId: result.outcome.commitId }],
  });
  const conflict = await reopened.initializeRepository({
    ...input,
    operationId: GitOperationIdSchema.parse(crypto.randomUUID()),
  });
  expect(conflict.outcome).toEqual({
    status: "conflict",
    actualHead: result.outcome.commitId,
  });
  expect(await reopened.readRepository(repoId, { kind: "summary" })).toEqual({
    kind: "summary",
    branches: [{ name: "main", commitId: result.outcome.commitId }],
  });
});

for (const point of ["before", "after"] as const) {
  test(`initialisation recovers the same operation after a failure ${point} the ref CAS`, async () => {
    const { root, nodeId, storage } = await fixture();
    const repoId = RepositoryIdSchema.parse(crypto.randomUUID());
    await storage.ensureRepository(repoId);
    const directory = join(root, repoId.slice(0, 2), `${repoId}.git`);
    const input = {
      repoId,
      nodeId,
      operationId: GitOperationIdSchema.parse(crypto.randomUUID()),
      template: "bun-typescript-v1" as const,
      requestedAt: new Date().toISOString(),
    };
    await expect(
      initializeNative(directory, input, async (args, data, environment) => {
        if (args[0] === "update-ref" && point === "before")
          throw new Error("Injected CAS failure");
        const operation = exec(
          "git",
          ["-c", "core.hooksPath=/dev/null", "-c", "core.fsync=all", ...args],
          {
            cwd: directory,
            env: {
              PATH: process.env.PATH,
              GIT_CONFIG_NOSYSTEM: "1",
              GIT_CONFIG_GLOBAL: "/dev/null",
              ...environment,
            },
          },
        );
        operation.child.stdin?.end(data ?? "");
        const result = await operation;
        if (args[0] === "update-ref" && point === "after")
          throw new Error("Injected CAS failure");
        return result.stdout;
      }),
    ).rejects.toThrow("Injected CAS failure");
    const intent = JSON.parse(
      await readFile(
        join(directory, ".ayumi-operations", input.operationId, "intent.json"),
        "utf8",
      ),
    ) as { candidate: string };
    expect(await storage.readRepository(repoId, { kind: "summary" })).toEqual({
      kind: "summary",
      branches:
        point === "after"
          ? [{ name: "main", commitId: CommitIdSchema.parse(intent.candidate) }]
          : [],
    });
    await storage.close();
    const restarted = await NativeGitStorage.open(root, nodeId);
    stores.push(restarted);
    const recovered = await restarted.initializeRepository(input);
    expect(recovered.outcome).toEqual({
      status: "applied",
      commitId: CommitIdSchema.parse(intent.candidate),
    });
    expect(await restarted.initializeRepository(input)).toEqual(recovered);
  });
}

test("integration atomically advances only the admitted base and durably replays its receipt", async () => {
  const { root, nodeId, storage } = await fixture(),
    repoId = RepositoryIdSchema.parse(crypto.randomUUID());
  await storage.ensureRepository(repoId);
  const initialized = await storage.initializeRepository({
    repoId,
    nodeId,
    operationId: GitOperationIdSchema.parse(crypto.randomUUID()),
    template: "bun-typescript-v1",
    requestedAt: new Date().toISOString(),
  });
  if (initialized.outcome.status !== "applied")
    throw new Error("Template initialization failed");
  const baseRevision = initialized.outcome.commitId,
    directory = join(root, repoId.slice(0, 2), `${repoId}.git`);
  const tree = (
    await exec("git", [
      "--git-dir",
      directory,
      "rev-parse",
      `${baseRevision}^{tree}`,
    ])
  ).stdout.trim();
  const candidate = CommitIdSchema.parse(
    (
      await exec("git", [
        "--git-dir",
        directory,
        "-c",
        "user.name=Test",
        "-c",
        "user.email=test@example.com",
        "commit-tree",
        tree,
        "-p",
        baseRevision,
        "-m",
        "Candidate",
      ])
    ).stdout.trim(),
  );
  const input = {
    repoId,
    nodeId,
    operationId: crypto.randomUUID(),
    baseRevision,
    revision: candidate,
  };
  const first = await storage.integrateRepository(input);
  expect(first.outcome.status).toBe("applied");
  expect(await storage.integrateRepository(input)).toEqual(first);
  expect(
    (
      await storage.integrateRepository({
        ...input,
        operationId: crypto.randomUUID(),
      })
    ).outcome,
  ).toMatchObject({ status: "conflict", reason: "base_changed" });
  await expect(
    storage.integrateRepository({ ...input, revision: baseRevision }),
  ).rejects.toThrow("reused");
  const secondCandidate = CommitIdSchema.parse(
    (
      await exec("git", [
        "--git-dir",
        directory,
        "-c",
        "user.name=Test",
        "-c",
        "user.email=test@example.com",
        "commit-tree",
        tree,
        "-p",
        candidate,
        "-m",
        "Next candidate",
      ])
    ).stdout.trim(),
  );
  await storage.integrateRepository({
    ...input,
    operationId: crypto.randomUUID(),
    baseRevision: candidate,
    revision: secondCandidate,
  });
  // A replay remains valid after a subsequent integration has advanced main.
  expect(await storage.integrateRepository(input)).toEqual(first);
  const unrelated = CommitIdSchema.parse(
    (
      await exec("git", [
        "--git-dir",
        directory,
        "-c",
        "user.name=Test",
        "-c",
        "user.email=test@example.com",
        "commit-tree",
        tree,
        "-m",
        "Unrelated",
      ])
    ).stdout.trim(),
  );
  expect(
    (
      await storage.integrateRepository({
        ...input,
        operationId: crypto.randomUUID(),
        baseRevision: secondCandidate,
        revision: unrelated,
      })
    ).outcome,
  ).toMatchObject({ status: "conflict", reason: "not_fast_forward" });
});
