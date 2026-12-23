import "dotenv/config";
import { fileURLToPath } from "node:url";
import { hostname } from "node:os";
import { NativeConnection, Worker } from "@temporalio/worker";
import { Client, Connection } from "@temporalio/client";
import { createDatabase } from "@newfront/db";
import { executionWorker } from "@newfront/db/schema/execution";
import { readWorkerEnv } from "@newfront/env/worker";
import { createActivities } from "./activities";
import { Actions } from "./actions";
import { ScriptedAgentRuntime } from "./adapters/scripted-agent";
import {
  LogNotifier,
  LogWebhookSender,
  NoCiRunner,
} from "./adapters/log-effects";
import { Dispatcher } from "./dispatcher";
import { TriggerSchedules } from "./schedules";

/**
 * Composition root: env-selected adapters behind narrow ports, the Temporal
 * worker hosting `interpretRun`, and the outbox dispatcher.
 */
const env = readWorkerEnv(process.env);
if (env.EXECUTION_ENGINE === "disabled") {
  console.log(
    "Execution is disabled (EXECUTION_ENGINE=disabled); the worker is idle.",
  );
  process.exit(0);
}
const database = createDatabase(env.DATABASE_URL);
const agents = new ScriptedAgentRuntime(
  database.db,
  env.SCRIPTED_AGENT_MODE,
  env.SCRIPTED_AGENT_FIXTURES,
);
const notifier = new LogNotifier(database.db);
const webhooks = new LogWebhookSender(database.db);
const actions = new Actions(database.db, notifier, webhooks, new NoCiRunner());

const connection = await NativeConnection.connect({
  address: env.TEMPORAL_ADDRESS,
});
const worker = await Worker.create({
  connection,
  namespace: env.TEMPORAL_NAMESPACE,
  taskQueue: env.TEMPORAL_TASK_QUEUE,
  workflowsPath: fileURLToPath(
    new URL("./workflows/index.ts", import.meta.url),
  ),
  activities: createActivities({ db: database.db, agents, actions }),
});
const client = new Client({
  connection: await Connection.connect({ address: env.TEMPORAL_ADDRESS }),
  namespace: env.TEMPORAL_NAMESPACE,
});
const schedules = new TriggerSchedules(
  database.db,
  client,
  env.TEMPORAL_TASK_QUEUE,
);
// Configuration events keep schedules current; this catches up on changes
// made while no worker was running.
await schedules.reconcileAll();
const dispatcher = new Dispatcher(
  database.db,
  client,
  env.TEMPORAL_TASK_QUEUE,
  schedules,
);

const workerId = `${hostname()}:${process.pid}`;
async function heartbeat() {
  const row = {
    id: workerId,
    agentRuntime: agents.kind,
    simulated: agents.simulated || notifier.simulated || webhooks.simulated,
    scriptedAgentMode: env.SCRIPTED_AGENT_MODE,
    temporalUiUrl: env.NODE_ENV === "production" ? null : env.TEMPORAL_UI_URL,
    heartbeatAt: new Date(),
  };
  await database.db
    .insert(executionWorker)
    .values(row)
    .onConflictDoUpdate({ target: executionWorker.id, set: row });
}
await heartbeat();
const beat = setInterval(() => void heartbeat().catch(console.error), 10_000);

let stopping = false;
async function shutdown() {
  if (stopping) return;
  stopping = true;
  clearInterval(beat);
  dispatcher.stop();
  worker.shutdown();
}
process.once("SIGINT", () => void shutdown());
process.once("SIGTERM", () => void shutdown());
console.log(
  `Worker ${workerId} on ${env.TEMPORAL_ADDRESS} (${env.TEMPORAL_TASK_QUEUE}); agents: ${agents.kind}/${env.SCRIPTED_AGENT_MODE} (simulated)`,
);
await Promise.all([worker.run(), dispatcher.run()]);
await database.db.delete(executionWorker).catch(() => undefined);
await database.close();
await connection.close();
