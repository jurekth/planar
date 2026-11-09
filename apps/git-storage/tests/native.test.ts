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
import { RepositoryIdSchema, StorageNodeIdSchema } from "@newfront/domain";
import { NativeGitStorage } from "../src/native";
import { createStorageApp } from "../src/app";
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
  ).toBe("/dev/null");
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
  expect(await readdir(root)).toEqual([".node-id", ".writer-lock"]);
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
