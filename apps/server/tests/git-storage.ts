import { mkdtemp, rm } from "node:fs/promises";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { createServer } from "node:net";

export async function availablePort() {
  const socket = createServer();
  await new Promise<void>((resolve, reject) => {
    socket.once("error", reject);
    socket.listen(0, "127.0.0.1", resolve);
  });
  const address = socket.address();
  if (!address || typeof address === "string")
    throw new Error("No test server port");
  await new Promise<void>((resolve, reject) =>
    socket.close((error) => (error ? reject(error) : resolve())),
  );
  return address.port;
}
export type StorageEnvironment = {
  GIT_STORAGE_URL: string;
  GIT_STORAGE_NODE_ID: string;
  GIT_STORAGE_TOKEN: string;
};

export async function withTestGitStorage(
  run: (env: StorageEnvironment, root: string) => Promise<void>,
) {
  const root = await mkdtemp(join(tmpdir(), "ayumi-storage-test-"));
  const port = await availablePort();
  const env = {
    GIT_STORAGE_URL: `http://127.0.0.1:${port}`,
    GIT_STORAGE_NODE_ID: crypto.randomUUID(),
    GIT_STORAGE_TOKEN: crypto.randomUUID() + crypto.randomUUID(),
  };
  const child = Bun.spawn(["node", "dist/index.mjs"], {
    cwd: new URL("../../git-storage/", import.meta.url).pathname,
    env: {
      ...process.env,
      ...env,
      GIT_STORAGE_ROOT: root,
      GIT_STORAGE_PORT: String(port),
    },
    stdout: "inherit",
    stderr: "inherit",
  });
  try {
    let ready = false;
    for (let attempt = 0; attempt < 100; attempt++) {
      if (child.exitCode !== null)
        throw new Error(`Storage exited before startup (${child.exitCode})`);
      try {
        ready = (await fetch(`${env.GIT_STORAGE_URL}/health`)).ok;
      } catch {
        /* The process has not bound its socket yet. */
      }
      if (ready) break;
      await Bun.sleep(50);
    }
    if (!ready) throw new Error("Storage startup timed out");
    await run(env, root);
  } finally {
    child.kill("SIGTERM");
    let timer: ReturnType<typeof setTimeout> | undefined;
    try {
      await Promise.race([
        child.exited,
        new Promise<never>((_, reject) => {
          timer = setTimeout(
            () => reject(new Error("Storage shutdown timed out")),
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
      await rm(root, { recursive: true, force: true });
    }
  }
}
