import { test } from "node:test";
import { readdir, readFile } from "node:fs/promises";
import { fileURLToPath } from "node:url";
import { Worker } from "@temporalio/worker";

/**
 * Replays recorded run histories against the current workflow and core code.
 * A semantic change to `packages/runtime` or `interpretRun` that would break
 * in-flight runs fails here. Record new fixtures with
 * `bun run --cwd apps/worker replay <runId> --save tests/histories/<name>.json`.
 */
const histories = new URL("./histories/", import.meta.url);
for (const file of await readdir(histories))
  test(`replays ${file}`, async () => {
    const history = JSON.parse(
      await readFile(new URL(file, histories), "utf8"),
    );
    await Worker.runReplayHistory(
      {
        workflowsPath: fileURLToPath(
          new URL("../src/workflows/index.ts", import.meta.url),
        ),
      },
      history,
      file,
    );
  });
