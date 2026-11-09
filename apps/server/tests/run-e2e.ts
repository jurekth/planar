import { withTestGitStorage } from "./git-storage";
import { withTestDatabase } from "./test-database";

await withTestDatabase(async (url) =>
  withTestGitStorage(async (storage) => {
    const child = Bun.spawn(
      [process.execPath, "run", "test:e2e", ...process.argv.slice(2)],
      {
        cwd: new URL("../../web/", import.meta.url).pathname,
        env: { ...process.env, ...storage, AYUMI_E2E_DATABASE_URL: url },
        stdout: "inherit",
        stderr: "inherit",
      },
    );
    const code = await child.exited;
    if (code !== 0) throw new Error(`Browser tests failed (${code})`);
  }),
);
