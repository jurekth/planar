import {
  verifyReceiptMigration,
  verifyRepositoryInitializationMigration,
} from "./migration-upgrade";
import { withTestGitStorage } from "./git-storage";
import { verifyServerRuntime } from "./runtime-smoke";
import { withTestDatabase } from "./test-database";

await verifyReceiptMigration();
await verifyRepositoryInitializationMigration();

await withTestDatabase(async (url) =>
  withTestGitStorage(async (storage, storageRoot) => {
    const child = Bun.spawn(
      [process.execPath, "test", "./tests/workspaces.integration.ts"],
      {
        cwd: new URL("../", import.meta.url).pathname,
        env: {
          ...process.env,
          ...storage,
          AYUMI_INTEGRATION_DATABASE_URL: url,
          AYUMI_INTEGRATION_STORAGE_ROOT: storageRoot,
        },
        stdout: "inherit",
        stderr: "inherit",
      },
    );
    const exitCode = await child.exited;
    if (exitCode !== 0)
      throw new Error(`Integration tests failed (${exitCode})`);
    await verifyServerRuntime("node", url, storage);
    await verifyServerRuntime(process.execPath, url, storage);
  }),
);
