import { spawn } from "node:child_process";
import { once } from "node:events";

/** A kernel file lock survives no process: closing stdin (including after a
 * parent crash) ends the holder. A second storage process cannot own the volume.
 */
export async function acquireWriter(path: string) {
  const holder = spawn(
    "flock",
    [
      "--nonblock",
      path,
      process.execPath,
      "-e",
      'process.stdout.write("ready\\n"); process.stdin.resume();',
    ],
    { stdio: ["pipe", "pipe", "pipe"], env: { PATH: process.env.PATH } },
  );
  const exited = once(holder, "exit");
  let timer: ReturnType<typeof setTimeout> | undefined;
  try {
    await Promise.race([
      once(holder.stdout, "data").then(([data]) => {
        if (String(data) !== "ready\n")
          throw new Error("Invalid storage writer handshake");
      }),
      exited.then(() => {
        throw new Error("Storage volume already has a writer");
      }),
      new Promise<never>((_, reject) => {
        timer = setTimeout(
          () => reject(new Error("Storage writer lock timed out")),
          5_000,
        );
      }),
    ]);
  } catch (error) {
    holder.kill("SIGTERM");
    await exited.catch(() => undefined);
    throw error;
  } finally {
    clearTimeout(timer);
  }
  return {
    assertHeld() {
      if (holder.exitCode !== null || holder.signalCode !== null)
        throw new Error("Storage writer lock was lost");
    },
    async close() {
      holder.stdin.end();
      await exited;
    },
  };
}
