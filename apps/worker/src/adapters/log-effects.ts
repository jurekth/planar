import type { Db } from "@newfront/db";
import type { ActivityOutcome } from "@newfront/runtime";
import type {
  ActivityContext,
  CiRunner,
  Notifier,
  WebhookSender,
} from "../ports";
import { appendLog } from "../log";

/**
 * Simulated delivery: writes the message to the run timeline instead of
 * sending it. Receipts and log entries are marked simulated.
 */
export class LogNotifier implements Notifier {
  readonly simulated = true;
  constructor(private readonly db: Db) {}
  async notify(
    ctx: ActivityContext,
    message: { userIds: string[]; body: string },
  ) {
    await appendLog(this.db, {
      runId: ctx.runId,
      attemptId: ctx.attemptId,
      kind: "notify",
      payload: { ...message, simulated: true },
    });
    return { providerRef: null };
  }
}
export class LogWebhookSender implements WebhookSender {
  readonly simulated = true;
  constructor(private readonly db: Db) {}
  async send(
    ctx: ActivityContext,
    request: { url: string; payload: Record<string, unknown> },
  ) {
    await appendLog(this.db, {
      runId: ctx.runId,
      attemptId: ctx.attemptId,
      kind: "webhook",
      payload: { url: request.url, payload: request.payload, simulated: true },
    });
    return { providerRef: null };
  }
}
/** No CI runner configured: `ci` fails with a typed reason, never success. */
export class NoCiRunner implements CiRunner {
  readonly kind = "none";
  async run(): Promise<ActivityOutcome> {
    return unsupported("No CI runner is configured");
  }
}
export function unsupported(detail: string): ActivityOutcome {
  return {
    outcome: "failure",
    outputs: {},
    usage: null,
    reason: `unsupported_action: ${detail}`,
    prompt: null,
    references: [],
    simulated: false,
  };
}
