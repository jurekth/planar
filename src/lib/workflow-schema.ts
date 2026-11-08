import type { WorkflowDefinition } from "@/types/workspace";
const artifacts = [
  "plan",
  "decision",
  "diff",
  "test report",
  "PR",
  "deployment",
  "summary",
  "cost",
  "string",
  "number",
  "boolean",
];
type RecordValue = Record<string, unknown>;
function object(value: unknown, path: string): RecordValue {
  if (!value || typeof value !== "object" || Array.isArray(value))
    throw Error(`${path} must be an object.`);
  return value as RecordValue;
}
function text(value: unknown, path: string) {
  if (typeof value !== "string") throw Error(`${path} must be text.`);
}
function number(value: unknown, path: string) {
  if (typeof value !== "number" || !Number.isFinite(value))
    throw Error(`${path} must be a finite number.`);
}
function boolean(value: unknown, path: string) {
  if (typeof value !== "boolean") throw Error(`${path} must be true or false.`);
}
function list(
  value: unknown,
  path: string,
  check: (v: unknown, p: string) => void,
) {
  if (!Array.isArray(value)) throw Error(`${path} must be an array.`);
  value.forEach((v, i) => check(v, `${path}[${i}]`));
}
function choice(value: unknown, values: string[], path: string) {
  if (typeof value !== "string" || !values.includes(value))
    throw Error(`${path} must be one of: ${values.join(", ")}.`);
}
function fields(
  o: RecordValue,
  keys: string[],
  check: (v: unknown, p: string) => void,
  path: string,
) {
  keys.forEach((k) => check(o[k], `${path}.${k}`));
}
function approver(value: unknown, path: string) {
  const a = object(value, path);
  choice(a.kind, ["person", "team", "role"], `${path}.kind`);
  text(a.id, `${path}.id`);
}
function retry(value: unknown, path: string) {
  const r = object(value, path);
  fields(r, ["maxAttempts", "delaySeconds"], number, path);
}
export function assertTrigger(value: unknown, path = "trigger") {
  const t = object(value, path);
  choice(
    t.type,
    ["issue", "schedule", "event", "chained", "manual"],
    `${path}.type`,
  );
  switch (t.type) {
    case "issue":
      choice(
        t.event,
        ["created", "labeled", "assigned", "status"],
        `${path}.event`,
      );
      boolean(t.excludeAgentCreated, `${path}.excludeAgentCreated`);
      for (const key of [
        "issueType",
        "label",
        "priority",
        "teamId",
        "project",
        "status",
      ])
        if (t[key] !== undefined) text(t[key], `${path}.${key}`);
      break;
    case "schedule":
      fields(t, ["cron", "timezone", "description"], text, path);
      try {
        new Intl.DateTimeFormat("en", { timeZone: t.timezone as string });
      } catch {
        throw Error("Invalid schedule timezone.");
      }
      break;
    case "event":
      choice(
        t.event,
        [
          "pr opened",
          "pr updated",
          "ci failed",
          "deployment failed",
          "deployment verified",
          "alert",
          "webhook",
          "merge",
        ],
        `${path}.event`,
      );
      if (t.branch !== undefined) text(t.branch, `${path}.branch`);
      break;
    case "chained":
      text(t.workflowId, `${path}.workflowId`);
      choice(t.outcome, ["succeeded", "failed"], `${path}.outcome`);
      break;
    case "manual":
      Object.entries(object(t.parameters, `${path}.parameters`)).forEach(
        ([k, v]) => text(v, `${path}.parameters.${k}`),
      );
  }
}
/** Structural validation is distinct from semantic editor diagnostics. */
export function assertWorkflowShape(
  value: unknown,
): asserts value is WorkflowDefinition {
  const d = object(value, "workflow");
  if (d.schemaVersion !== 1) throw Error("schemaVersion must be 1.");
  fields(
    d,
    ["id", "name", "description", "teamId", "policyId", "editedAt"],
    text,
    "workflow",
  );
  number(d.budget, "workflow.budget");
  choice(d.status, ["draft", "published", "archived"], "workflow.status");
  choice(
    d.workType,
    ["standard", "security", "production"],
    "workflow.workType",
  );
  list(d.variables, "variables", (value, path) => {
    const v = object(value, path);
    text(v.name, `${path}.name`);
    choice(v.type, artifacts, `${path}.type`);
    boolean(v.required, `${path}.required`);
    if (v.defaultValue !== undefined)
      text(v.defaultValue, `${path}.defaultValue`);
  });
  list(d.nodes, "nodes", (value, path) => {
    const n = object(value, path);
    fields(n, ["id", "name", "notes"], text, path);
    if (n.lockedByPolicy !== undefined)
      text(n.lockedByPolicy, `${path}.lockedByPolicy`);
    const p = object(n.position, `${path}.position`);
    fields(p, ["x", "y"], number, `${path}.position`);
    for (const key of ["inputs", "outputs"])
      list(n[key], `${path}.${key}`, (value, path) => {
        const p = object(value, path);
        fields(p, ["id", "name"], text, path);
        choice(p.type, artifacts, `${path}.type`);
        boolean(p.required, `${path}.required`);
      });
    const c = object(n.config, `${path}.config`);
    const at = `${path}.config`;
    choice(
      n.type,
      [
        "trigger",
        "agent",
        "checkpoint",
        "condition",
        "fork",
        "join",
        "loop",
        "action",
        "wait",
        "subworkflow",
        "end",
      ],
      `${path}.type`,
    );
    switch (n.type) {
      case "trigger":
        assertTrigger(c.trigger, `${at}.trigger`);
        break;
      case "agent":
        choice(
          c.role,
          [
            "planning",
            "coding",
            "testing",
            "review",
            "docs",
            "triage",
            "custom",
          ],
          `${at}.role`,
        );
        fields(
          c,
          ["agent", "repo", "branch", "prompt", "model", "runtime"],
          text,
          at,
        );
        choice(c.permissions, ["read", "branch-write"], `${at}.permissions`);
        list(c.tools, `${at}.tools`, text);
        fields(c, ["budget", "timeoutMinutes"], number, at);
        retry(c.retry, `${at}.retry`);
        break;
      case "checkpoint":
        choice(
          c.subtype,
          ["approve plan", "decision", "review", "approve deploy", "input"],
          `${at}.subtype`,
        );
        list(c.approvers, `${at}.approvers`, approver);
        fields(c, ["requiredCount", "slaHours"], number, at);
        choice(
          c.onTimeout,
          ["escalate", "reject", "cancel"],
          `${at}.onTimeout`,
        );
        break;
      case "condition":
        fields(c, ["expression", "defaultBranch"], text, at);
        list(c.branches, `${at}.branches`, text);
        break;
      case "fork":
        text(c.joinId, `${at}.joinId`);
        break;
      case "join":
        text(c.forkId, `${at}.forkId`);
        number(c.count, `${at}.count`);
        choice(c.rule, ["all", "any", "quorum"], `${at}.rule`);
        break;
      case "loop":
        number(c.maxAttempts, `${at}.maxAttempts`);
        text(c.exitOutcome, `${at}.exitOutcome`);
        break;
      case "action":
        choice(
          c.action,
          [
            "open PR",
            "update PR",
            "comment",
            "merge",
            "deploy",
            "create task",
            "update task",
            "notify",
            "webhook",
            "set variable",
          ],
          `${at}.action`,
        );
        fields(c, ["target", "template"], text, at);
        boolean(c.production, `${at}.production`);
        break;
      case "wait":
        choice(c.kind, ["duration", "event", "run"], `${at}.kind`);
        number(c.seconds, `${at}.seconds`);
        if (c.event !== undefined) text(c.event, `${at}.event`);
        if (c.runId !== undefined) text(c.runId, `${at}.runId`);
        break;
      case "subworkflow":
        text(c.workflowId, `${at}.workflowId`);
        if (c.version !== "latest") number(c.version, `${at}.version`);
        break;
      case "end":
        choice(
          c.outcome,
          ["done", "failed", "canceled", "handed off"],
          `${at}.outcome`,
        );
        break;
    }
  });
  list(d.edges, "edges", (value, path) => {
    const e = object(value, path);
    fields(e, ["id", "source", "target", "outcome"], text, path);
    list(e.artifacts, `${path}.artifacts`, text);
    for (const key of ["condition", "sourcePort", "targetPort"])
      if (e[key] !== undefined) text(e[key], `${path}.${key}`);
  });
}
