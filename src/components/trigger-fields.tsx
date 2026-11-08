import { useState } from "react";
import type { Trigger } from "@/types/workspace";
import { useWorkspace } from "@/mocks/workspace-store";
export function TriggerFields({
  value,
  onChange,
}: {
  value: Trigger;
  onChange: (trigger: Trigger) => void;
}) {
  const s = useWorkspace();
  const [parameters, setParameters] = useState(
    value.type === "manual" ? JSON.stringify(value.parameters) : "{}",
  );
  function update(next: Record<string, unknown>) {
    onChange({ ...value, ...next } as Trigger);
  }
  return (
    <>
      <label>
        Trigger family
        <select
          value={value.type}
          onChange={(e) => {
            const type = e.target.value;
            onChange(
              type === "issue"
                ? { type, event: "created", excludeAgentCreated: true }
                : type === "schedule"
                  ? {
                      type,
                      cron: "0 2 * * *",
                      timezone: "Europe/Berlin",
                      description: "Nightly at 02:00",
                    }
                  : type === "event"
                    ? { type, event: "ci failed", branch: "main" }
                    : type === "chained"
                      ? { type, workflowId: "ci", outcome: "succeeded" }
                      : { type: "manual", parameters: {} },
            );
          }}
        >
          {["issue", "schedule", "event", "chained", "manual"].map((t) => (
            <option key={t}>{t}</option>
          ))}
        </select>
      </label>
      {value.type === "issue" && (
        <>
          <label>
            Issue event
            <select
              value={value.event}
              onChange={(e) => update({ event: e.target.value })}
            >
              {["created", "labeled", "assigned", "status"].map((t) => (
                <option key={t}>{t}</option>
              ))}
            </select>
          </label>
          {(
            ["issueType", "label", "priority", "project", "status"] as const
          ).map((key) => (
            <label key={key}>
              {
                {
                  issueType: "Issue type",
                  label: "Label",
                  priority: "Priority",
                  project: "Project",
                  status: "Status",
                }[key]
              }
              <input
                value={value[key] || ""}
                onChange={(e) => update({ [key]: e.target.value })}
              />
            </label>
          ))}
          <label>
            Team filter
            <select
              value={value.teamId || ""}
              onChange={(e) => update({ teamId: e.target.value || undefined })}
            >
              <option value="">Any team</option>
              {s.teams.map((t) => (
                <option key={t.id} value={t.id}>
                  {t.name}
                </option>
              ))}
            </select>
          </label>
          <label>
            <span>
              <input
                type="checkbox"
                checked={value.excludeAgentCreated}
                onChange={(e) =>
                  update({ excludeAgentCreated: e.target.checked })
                }
              />{" "}
              Exclude agent-created issues
            </span>
          </label>
        </>
      )}
      {value.type === "schedule" && (
        <>
          <label>
            Recurrence
            <select
              value={value.cron}
              onChange={(e) =>
                update({
                  cron: e.target.value,
                  description: e.target.selectedOptions[0]?.text || "",
                })
              }
            >
              {[
                ["0 * * * *", "Hourly"],
                ["0 2 * * *", "Nightly at 02:00"],
                ["0 9 * * 1", "Mondays at 09:00"],
                ["0 9 * * 1-5", "Weekdays at 09:00"],
              ].map(([v, l]) => (
                <option key={v} value={v}>
                  {l}
                </option>
              ))}
            </select>
          </label>
          <label>
            Cron expression
            <input
              value={value.cron}
              onChange={(e) => update({ cron: e.target.value })}
            />
          </label>
          <label>
            Timezone
            <select
              value={value.timezone}
              onChange={(e) => update({ timezone: e.target.value })}
            >
              {["Europe/Berlin", "UTC", "America/New_York", "Asia/Tokyo"].map(
                (t) => (
                  <option key={t}>{t}</option>
                ),
              )}
            </select>
          </label>
        </>
      )}
      {value.type === "event" && (
        <>
          <label>
            Event
            <select
              value={value.event}
              onChange={(e) => update({ event: e.target.value })}
            >
              {[
                "pr opened",
                "pr updated",
                "ci failed",
                "deployment failed",
                "deployment verified",
                "alert",
                "webhook",
                "merge",
              ].map((t) => (
                <option key={t}>{t}</option>
              ))}
            </select>
          </label>
          <label>
            Branch
            <input
              value={value.branch || ""}
              onChange={(e) => update({ branch: e.target.value })}
            />
          </label>
        </>
      )}
      {value.type === "chained" && (
        <>
          <label>
            Preceding workflow
            <select
              value={value.workflowId}
              onChange={(e) => update({ workflowId: e.target.value })}
            >
              {s.workflows.map((w) => (
                <option key={w.id} value={w.id}>
                  {w.name}
                </option>
              ))}
            </select>
          </label>
          <label>
            Outcome
            <select
              value={value.outcome}
              onChange={(e) => update({ outcome: e.target.value })}
            >
              <option>succeeded</option>
              <option>failed</option>
            </select>
          </label>
        </>
      )}
      {value.type === "manual" && (
        <label>
          Default parameters (JSON)
          <textarea
            value={parameters}
            onChange={(e) => setParameters(e.target.value)}
            onBlur={() => {
              try {
                const p: unknown = JSON.parse(parameters);
                if (
                  p &&
                  typeof p === "object" &&
                  !Array.isArray(p) &&
                  Object.values(p).every((v) => typeof v === "string")
                )
                  update({ parameters: p });
              } catch {
                /* Preserve last valid parameters. */
              }
            }}
          />
        </label>
      )}
    </>
  );
}
