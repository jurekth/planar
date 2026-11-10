import { artifactTypes, availableVariables } from "@/lib/workflow";
import type { WorkflowDefinition, WorkflowNode } from "@/types/workspace";
import { useWorkspace } from "@/mocks/workspace-store";
import { TriggerFields } from "@/components/trigger-fields";
export function NodeInspector({
  node,
  onChange,
  disabled,
  definition,
}: {
  node: WorkflowNode;
  onChange: (node: WorkflowNode) => void;
  disabled: boolean;
  definition: WorkflowDefinition;
}) {
  const s = useWorkspace();
  function config(key: string, value: unknown) {
    onChange({
      ...node,
      config: { ...node.config, [key]: value },
    } as WorkflowNode);
  }
  const c = node.config as unknown as Record<string, unknown>;
  const field = (key: string, label: string, type = "text") => (
    <label key={key}>
      {label}
      <input
        type={type}
        value={String(c[key] ?? "")}
        onChange={(e) =>
          config(
            key,
            type === "number" ? Number(e.target.value) : e.target.value,
          )
        }
      />
    </label>
  );
  const pick = (key: string, label: string, values: string[]) => (
    <label key={key}>
      {label}
      <select
        value={String(c[key])}
        onChange={(e) => config(key, e.target.value)}
      >
        {values.map((v) => (
          <option key={v}>{v}</option>
        ))}
      </select>
    </label>
  );
  return (
    <fieldset
      className="workspace-form"
      disabled={disabled}
      title={
        disabled
          ? "Only team Members and Admins can edit this workflow"
          : undefined
      }
    >
      <label>
        Name
        <input
          value={node.name}
          onChange={(e) => onChange({ ...node, name: e.target.value })}
        />
      </label>
      <p className="row-meta">
        {node.type}
        {node.lockedByPolicy
          ? ` · Locked by ${node.lockedByPolicy} policy`
          : ""}
      </p>
      <details>
        <summary>Configuration</summary>
        {node.type === "trigger" && (
          <TriggerFields
            value={node.config.trigger}
            onChange={(trigger) => config("trigger", trigger)}
          />
        )}
        {node.type === "agent" && (
          <>
            {pick("role", "Agent role", [
              "planning",
              "coding",
              "testing",
              "review",
              "docs",
              "triage",
              "custom",
            ])}
            {field("agent", "Agent")}
            {field("repo", "Repository")}
            {field("branch", "Branch")}
            <label>
              Instructions
              <textarea
                value={node.config.prompt}
                onChange={(e) => config("prompt", e.target.value)}
              />
            </label>
            <label>
              Insert variable
              <select
                value=""
                onChange={(e) =>
                  config(
                    "prompt",
                    `${node.config.prompt} {{${e.target.value}}}`,
                  )
                }
              >
                <option value="">Choose input or output…</option>
                {availableVariables(definition, node.id).map((v) => (
                  <option key={v}>{v}</option>
                ))}
              </select>
            </label>
            {field("model", "Model")}
            {field("runtime", "Runtime")}
            {pick("permissions", "Permission scope", ["read", "branch-write"])}
            <label>
              Tools
              <input
                value={node.config.tools.join(", ")}
                onChange={(e) =>
                  config(
                    "tools",
                    e.target.value.split(",").map((t) => t.trim()),
                  )
                }
              />
            </label>
            {field("budget", "Cost budget ($)", "number")}
            {field("timeoutMinutes", "Timeout (minutes)", "number")}
            <label>
              Retry attempts
              <input
                type="number"
                min={1}
                max={100}
                value={node.config.retry.maxAttempts}
                onChange={(e) =>
                  config("retry", {
                    ...node.config.retry,
                    maxAttempts: Number(e.target.value),
                  })
                }
              />
            </label>
            <label>
              Retry delay (seconds)
              <input
                type="number"
                min={0}
                value={node.config.retry.delaySeconds}
                onChange={(e) =>
                  config("retry", {
                    ...node.config.retry,
                    delaySeconds: Number(e.target.value),
                  })
                }
              />
            </label>
          </>
        )}
        {node.type === "checkpoint" && (
          <>
            {pick("subtype", "Checkpoint", [
              "approve plan",
              "decision",
              "review",
              "approve deploy",
              "input",
            ])}
            <label>
              Eligible approvers
              <select
                multiple
                value={node.config.approvers.map((a) => `${a.kind}:${a.id}`)}
                onChange={(e) =>
                  config(
                    "approvers",
                    Array.from(e.target.selectedOptions, (o) => {
                      const [kind, id] = o.value.split(":");
                      return { kind, id };
                    }),
                  )
                }
              >
                {s.members.map((m) => (
                  <option value={`person:${m.id}`} key={m.id}>
                    {m.name}
                  </option>
                ))}
                {s.teams.map((t) => (
                  <option value={`team:${t.id}`} key={t.id}>
                    {t.name} team
                  </option>
                ))}
                {["Security approver", "Release approver"].map((r) => (
                  <option key={r} value={`role:${r}`}>
                    {r}
                  </option>
                ))}
              </select>
            </label>
            {field("requiredCount", "Distinct approvals required", "number")}
            {field("slaHours", "Escalate after (hours)", "number")}
            {pick("onTimeout", "On timeout", ["escalate", "reject", "cancel"])}
          </>
        )}
        {node.type === "condition" && (
          <>
            {field("expression", "Condition expression")}
            <label>
              Insert condition variable
              <select
                value=""
                onChange={(e) =>
                  config(
                    "expression",
                    `${node.config.expression} {{${e.target.value}}}`,
                  )
                }
              >
                <option value="">Choose upstream input…</option>
                {availableVariables(definition, node.id).map((v) => (
                  <option key={v}>{v}</option>
                ))}
              </select>
            </label>
            <label>
              Branches (comma separated)
              <input
                value={node.config.branches.join(", ")}
                onChange={(e) =>
                  config(
                    "branches",
                    e.target.value.split(",").map((v) => v.trim()),
                  )
                }
              />
            </label>
            {field("defaultBranch", "Default branch")}
          </>
        )}
        {node.type === "fork" && field("joinId", "Matching join node ID")}
        {node.type === "join" && (
          <>
            {field("forkId", "Matching fork node ID")}
            {pick("rule", "Join rule", ["all", "any", "quorum"])}
            {field("count", "Required successes", "number")}
          </>
        )}
        {node.type === "loop" && (
          <>
            {field("maxAttempts", "Maximum attempts", "number")}
            {field("exitOutcome", "Exhausted outcome")}
          </>
        )}
        {node.type === "action" && (
          <>
            {pick("action", "Action", [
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
            ])}
            {field("target", "Target")}
            <label>
              Template
              <textarea
                value={node.config.template}
                onChange={(e) => config("template", e.target.value)}
              />
            </label>
            <label>
              <span>
                <input
                  type="checkbox"
                  checked={node.config.production}
                  onChange={(e) => config("production", e.target.checked)}
                />{" "}
                Production action
              </span>
            </label>
          </>
        )}
        {node.type === "wait" && (
          <>
            {pick("kind", "Wait for", ["duration", "event", "run"])}
            {field("seconds", "Duration (seconds)", "number")}
            {field("event", "External event")}
            {field("runId", "Run ID")}
          </>
        )}
        {node.type === "subworkflow" && (
          <>
            <label>
              Workflow
              <select
                value={node.config.workflowId}
                onChange={(e) => config("workflowId", e.target.value)}
              >
                {s.workflows
                  .filter((w) => w.id !== definition.id)
                  .map((w) => (
                    <option value={w.id} key={w.id}>
                      {w.name}
                    </option>
                  ))}
              </select>
            </label>
            <label>
              Version
              <input
                value={node.config.version}
                onChange={(e) =>
                  config(
                    "version",
                    e.target.value === "latest"
                      ? "latest"
                      : Number(e.target.value),
                  )
                }
              />
            </label>
          </>
        )}
        {node.type === "end" &&
          pick("outcome", "Terminal state", [
            "done",
            "failed",
            "canceled",
            "handed off",
          ])}
      </details>
      <details>
        <summary>Inputs / outputs</summary>
        {(["inputs", "outputs"] as const).map((key) => (
          <div key={key} className="workspace-form mt-3">
            <h3>{key}</h3>
            {node[key].map((port) => (
              <div className="workspace-form" key={port.id}>
                <label>
                  Port name
                  <input
                    value={port.name}
                    onChange={(e) =>
                      onChange({
                        ...node,
                        [key]: node[key].map((p) =>
                          p.id === port.id ? { ...p, name: e.target.value } : p,
                        ),
                      })
                    }
                  />
                </label>
                <label>
                  Artifact type
                  <select
                    value={port.type}
                    onChange={(e) =>
                      onChange({
                        ...node,
                        [key]: node[key].map((p) =>
                          p.id === port.id ? { ...p, type: e.target.value } : p,
                        ),
                      })
                    }
                  >
                    {artifactTypes.map((type) => (
                      <option key={type}>{type}</option>
                    ))}
                  </select>
                </label>
                <label>
                  <span>
                    <input
                      type="checkbox"
                      checked={port.required}
                      onChange={(e) =>
                        onChange({
                          ...node,
                          [key]: node[key].map((p) =>
                            p.id === port.id
                              ? { ...p, required: e.target.checked }
                              : p,
                          ),
                        })
                      }
                    />{" "}
                    Required
                  </span>
                </label>
                <button
                  className="tab-pill"
                  onClick={() =>
                    onChange({
                      ...node,
                      [key]: node[key].filter((p) => p.id !== port.id),
                    })
                  }
                >
                  Remove port
                </button>
              </div>
            ))}
            <button
              className="tab-pill"
              onClick={() =>
                onChange({
                  ...node,
                  [key]: [
                    ...node[key],
                    {
                      id: crypto.randomUUID(),
                      name: "artifact",
                      type: "summary",
                      required: true,
                    },
                  ],
                })
              }
            >
              Add {key === "inputs" ? "input" : "output"} port
            </button>
          </div>
        ))}
      </details>
      <label>
        Notes
        <textarea
          value={node.notes}
          onChange={(e) => onChange({ ...node, notes: e.target.value })}
        />
      </label>
    </fieldset>
  );
}
