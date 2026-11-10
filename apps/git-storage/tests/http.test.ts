import { expect, test } from "bun:test";
import { execFile } from "node:child_process";
import { promisify } from "node:util";
import { gzipSync } from "node:zlib";
import {
  access,
  mkdtemp,
  mkdir,
  readFile,
  rm,
  writeFile,
} from "node:fs/promises";
import { tmpdir } from "node:os";
import { join } from "node:path";
import {
  GitStorageClient,
  gitHttpOptionsSchema,
  GIT_HTTP_REQUEST_LIMIT,
  type GitHttpOperation,
} from "@newfront/git";
import {
  GitAccessScopeSchema,
  CommitIdSchema,
  RepositoryIdSchema,
  StorageNodeIdSchema,
} from "@newfront/domain";
import { NativeGitStorage } from "../src/native";
import { createStorageApp } from "../src/app";

const exec = promisify(execFile);
const gitEnvironment = {
  PATH: process.env.PATH,
  GIT_CONFIG_NOSYSTEM: "1",
  GIT_CONFIG_GLOBAL: "/dev/null",
  GIT_AUTHOR_NAME: "HTTP test",
  GIT_AUTHOR_EMAIL: "http@example.com",
  GIT_COMMITTER_NAME: "HTTP test",
  GIT_COMMITTER_EMAIL: "http@example.com",
  GIT_TERMINAL_PROMPT: "0",
};
const git = (cwd: string, args: string[]) =>
  exec("git", ["-c", "core.hooksPath=/dev/null", ...args], {
    cwd,
    env: gitEnvironment,
    timeout: 10_000,
  });

async function fixture(
  run: (value: {
    root: string;
    repoId: ReturnType<typeof RepositoryIdSchema.parse>;
    storage: NativeGitStorage;
    privateUrl: string;
    token: string;
    url: (scope: "read" | "initialise" | "branches") => string;
  }) => Promise<void>,
) {
  const root = await mkdtemp(join(tmpdir(), "ayumi-git-http-"));
  const nodeId = StorageNodeIdSchema.parse(crypto.randomUUID());
  const repoId = RepositoryIdSchema.parse(crypto.randomUUID());
  const storage = await NativeGitStorage.open(root, nodeId);
  const token = crypto.randomUUID() + crypto.randomUUID();
  const app = createStorageApp(storage, token);
  const privateServer = Bun.serve({
    hostname: "127.0.0.1",
    port: 0,
    fetch: app.fetch,
  });
  const client = new GitStorageClient(privateServer.url.origin, token, nodeId);
  // A test transport bridge, not product authentication. The production gateway
  // must resolve a revocable credential and obtain the grant from server policy.
  const bridge = Bun.serve({
    hostname: "127.0.0.1",
    port: 0,
    async fetch(request) {
      const url = new URL(request.url);
      const [, access, repository, ...parts] = url.pathname.split("/");
      const scope = GitAccessScopeSchema.safeParse(access);
      if (!scope.success || repository !== `${repoId}.git`)
        return new Response(null, { status: 404 });
      const endpoint = parts.join("/");
      let operation: GitHttpOperation;
      if (
        request.method === "GET" &&
        endpoint === "info/refs" &&
        url.searchParams.get("service") === "git-upload-pack"
      )
        operation = "advertise-upload";
      else if (
        request.method === "GET" &&
        endpoint === "info/refs" &&
        url.searchParams.get("service") === "git-receive-pack"
      )
        operation = "advertise-receive";
      else if (request.method === "POST" && endpoint === "git-upload-pack")
        operation = "upload";
      else if (request.method === "POST" && endpoint === "git-receive-pack")
        operation = "receive";
      else return new Response(null, { status: 404 });
      const options = gitHttpOptionsSchema.parse({
        encoding: request.headers.get("Content-Encoding") ?? "identity",
        protocol: request.headers.get("Git-Protocol") ?? "version=0",
      });
      let body = new Uint8Array(await request.arrayBuffer());
      // Exercise native gzip handling with requests produced by the real Git
      // client, including its protocol-v2 negotiation; no packet parser here.
      if (operation === "upload" && options.encoding === "identity") {
        body = new Uint8Array(gzipSync(body));
        options.encoding = "gzip";
      }
      const response = await client.httpRepository(repoId, {
        access: scope.data,
        operation,
        body,
        ...options,
      });
      return new Response(Uint8Array.from(response.body).buffer, {
        status: response.status,
        headers: { "Content-Type": response.contentType },
      });
    },
  });
  try {
    await storage.ensureRepository(repoId);
    await run({
      root,
      repoId,
      storage,
      token,
      privateUrl: privateServer.url.origin,
      url: (scope) => `${bridge.url.origin}/${scope}/${repoId}.git`,
    });
  } finally {
    await bridge.stop(true);
    await privateServer.stop(true);
    await storage.close();
    await rm(root, { recursive: true, force: true });
  }
}

async function seed(root: string, name: string, content: string) {
  const directory = join(root, name);
  await mkdir(directory);
  await git(directory, ["init", "--initial-branch=main"]);
  await writeFile(join(directory, "hello.ts"), content);
  await git(directory, ["add", "hello.ts"]);
  await git(directory, ["commit", "-m", name]);
  const id = CommitIdSchema.parse(
    (await git(directory, ["rev-parse", "HEAD"])).stdout.trim(),
  );
  return { directory, id };
}

test("native HTTP imports once, clones real objects and protects refs on every receive", async () => {
  await fixture(async ({ root, repoId, storage, url }) => {
    const first = await seed(root, "source", "export const value = 1;\n");
    await expect(
      exec(
        "git",
        [
          "push",
          join(root, repoId.slice(0, 2), `${repoId}.git`),
          "HEAD:refs/heads/main",
        ],
        { cwd: first.directory, env: gitEnvironment },
      ),
    ).rejects.toThrow();
    await git(first.directory, [
      "push",
      url("initialise"),
      "HEAD:refs/heads/main",
    ]);
    await git(root, ["clone", url("read"), "clone"]);
    expect(await readFile(join(root, "clone", "hello.ts"), "utf8")).toBe(
      "export const value = 1;\n",
    );
    await writeFile(
      join(first.directory, "hello.ts"),
      "export const value = 2;\n",
    );
    await git(first.directory, ["commit", "-am", "Update"]);
    await expect(
      git(first.directory, ["push", url("read"), "HEAD:refs/heads/user/work"]),
    ).rejects.toThrow();
    for (const scope of ["initialise", "branches"] as const) {
      await expect(
        git(first.directory, [
          "push",
          "--force",
          url(scope),
          "HEAD:refs/heads/main",
        ]),
      ).rejects.toThrow();
      await expect(
        git(first.directory, ["push", url(scope), ":refs/heads/main"]),
      ).rejects.toThrow();
    }
    for (const ref of [
      "refs/heads/ayumi/run",
      "refs/tags/release",
      "refs/replace/" + first.id,
    ]) {
      await expect(
        git(first.directory, ["push", url("branches"), `HEAD:${ref}`]),
      ).rejects.toThrow();
    }
    await git(first.directory, [
      "push",
      url("branches"),
      "HEAD:refs/heads/user/work",
    ]);
    await expect(
      git(first.directory, [
        "push",
        url("branches"),
        "HEAD:refs/heads/main",
        "HEAD:refs/heads/user/rejected-batch",
      ]),
    ).rejects.toThrow();
    const result = await storage.readRepository(repoId, { kind: "summary" });
    expect(result).toMatchObject({
      kind: "summary",
      branches: [{ name: "main", commitId: first.id }, { name: "user/work" }],
    });

    // A repository-local hook/config cannot replace the storage policy hook.
    const bare = join(root, repoId.slice(0, 2), `${repoId}.git`);
    const malicious = join(root, "repository-hooks");
    await mkdir(malicious);
    const marker = join(root, "hook-executed");
    await writeFile(
      join(malicious, "pre-receive"),
      `#!/bin/sh\ntouch '${marker}'\n`,
      { mode: 0o700 },
    );
    await git(bare, ["config", "core.hooksPath", malicious]);
    await expect(
      git(first.directory, ["push", url("branches"), "HEAD:refs/heads/main"]),
    ).rejects.toThrow();
    await expect(access(marker)).rejects.toThrow();
    await git(first.directory, [
      "push",
      url("branches"),
      "HEAD:refs/heads/user/another",
    ]);
    await expect(access(marker)).rejects.toThrow();
  });
}, 30_000);

test("concurrent initial imports cannot overwrite the protected ref", async () => {
  await fixture(async ({ root, repoId, storage, url }) => {
    const a = await seed(root, "a", "export const value = 'a';\n");
    const b = await seed(root, "b", "export const value = 'b';\n");
    const results = await Promise.allSettled(
      [a, b].map(({ directory }) =>
        git(directory, ["push", url("initialise"), "HEAD:refs/heads/main"]),
      ),
    );
    expect(
      results.filter((result) => result.status === "fulfilled"),
    ).toHaveLength(1);
    const winner = results[0]!.status === "fulfilled" ? a : b;
    expect(await storage.readRepository(repoId, { kind: "summary" })).toEqual({
      kind: "summary",
      branches: [{ name: "main", commitId: winner.id }],
    });
  });
}, 30_000);

test("private HTTP admission rejects missing credentials, wrong placement and oversized input", async () => {
  await fixture(async ({ privateUrl, storage, repoId, token }) => {
    const path = `${privateUrl}/internal/repositories/http/${storage.nodeId}/${repoId}/advertise-upload`;
    expect((await fetch(path, { method: "POST" })).status).toBe(401);
    expect(
      (
        await fetch(path.replace(storage.nodeId, crypto.randomUUID()), {
          method: "POST",
          headers: {
            Authorization: `Bearer ${token}`,
            "X-Ayumi-Git-Access": "read",
          },
        })
      ).status,
    ).toBe(409);
    expect(
      (
        await fetch(path, {
          method: "POST",
          headers: {
            Authorization: `Bearer ${token}`,
            "X-Ayumi-Git-Access": "read",
          },
          body: new Uint8Array(GIT_HTTP_REQUEST_LIMIT + 1),
        })
      ).status,
    ).toBe(413);
    const requests = Array.from({ length: 4 }, () =>
      storage.httpRepository(repoId, {
        operation: "advertise-upload",
        access: "read",
        body: new Uint8Array(),
      }),
    );
    expect(
      (
        await storage.httpRepository(repoId, {
          operation: "advertise-upload",
          access: "read",
          body: new Uint8Array(),
        })
      ).status,
    ).toBe(503);
    expect(
      (await Promise.all(requests)).every(
        (response) => response.status === 200,
      ),
    ).toBe(true);
  });
});
