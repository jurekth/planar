import "dotenv/config";
import { fileURLToPath } from "node:url";
import { writeFile } from "node:fs/promises";
import { Client, Connection } from "@temporalio/client";
import { Worker } from "@temporalio/worker";
import { historyToJSON } from "@temporalio/common/lib/proto-utils";
import { readWorkerEnv } from "@newfront/env/worker";

/**
 * Replays a run's recorded Temporal history against the current workflow
 * code. Non-determinism after a change to `packages/runtime` or the workflow
 * fails loudly here. `--save <file>` also stores the history as a fixture.
 *
 *   bun run --cwd apps/worker replay <runId> [--save tests/histories/name.json]
 */
const [runId, flag, file] = process.argv.slice(2);
if (!runId) throw new Error("Usage: replay <runId> [--save <file>]");
const env = readWorkerEnv(process.env);
const client = new Client({
  connection: await Connection.connect({ address: env.TEMPORAL_ADDRESS }),
  namespace: env.TEMPORAL_NAMESPACE,
});
const history = await client.workflow.getHandle(runId).fetchHistory();
await Worker.runReplayHistory(
  {
    workflowsPath: fileURLToPath(
      new URL("./workflows/index.ts", import.meta.url),
    ),
  },
  history,
  runId,
);
console.log(
  `Replayed ${history.events?.length ?? 0} events for ${runId}: deterministic`,
);
if (flag === "--save" && file) {
  await writeFile(file, historyToJSON(history));
  console.log(`Saved history to ${file}`);
}
await client.connection.close();
