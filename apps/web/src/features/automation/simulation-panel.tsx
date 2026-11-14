import { WorkflowInvocation } from "./workflow-invocation";
import { tagDisplayName } from "@/lib/tags";
import { useState } from "react";
import { Select } from "@newfront/ui/components/select";
import { MultiSelect } from "@newfront/ui/components/multi-select";
import { Button } from "@newfront/ui/components/button";
import {
  EventKindSchema,
  UserIdSchema,
  type Configuration,
} from "@newfront/domain";
import { useProductWorkspace } from "@/features/workspace";
import { useCommand, useMembers, useIssues } from "@/features/work/data";
import { CommandError } from "@/features/work/shared";
import { client } from "@/utils/orpc";
import { Field } from "./fields";
export function SimulationPanel({
  item,
  items,
  disabled = false,
}: {
  item: Configuration;
  items: Configuration[];
  disabled?: boolean;
}) {
  const d = item.definition,
    { workspace } = useProductWorkspace(),
    command = useCommand(),
    members = useMembers(),
    issues = useIssues();
  const [tagIds, setTagIds] = useState<string[]>([]),
    [status, setStatus] = useState("backlog"),
    [assigneeId, setAssigneeId] = useState(""),
    [event, setEvent] = useState(d.kind === "trigger" ? d.event : "manual"),
    [eventTagId, setEventTagId] = useState(
      d.kind === "trigger" ? (d.eventTagId ?? "") : "",
    ),
    [result, setResult] = useState<Awaited<
      ReturnType<typeof client.automation.dryRun>
    > | null>(null),
    [issueId, setIssueId] = useState("");
  return (
    <div className="wf-sim">
      <section>
        <h3>Run workflow</h3>
        {d.kind !== "workflow" && (
          <Field label="Issue">
            <Select
              aria-label="Run issue"
              value={issueId}
              onValueChange={setIssueId}
              options={[
                { value: "", label: "Choose issue" },
                ...(issues.data?.items ?? []).map((v) => ({
                  value: v.id,
                  label: v.title,
                })),
              ]}
            />
          </Field>
        )}
        <WorkflowInvocation
          item={item}
          issueId={issueId || null}
          disabled={disabled || command.pending}
        />
      </section>
      <section>
        <h3>Dry-run</h3>
        <p className="wf-muted">
          Check a sample issue against this definition.
        </p>
        <div className="wf-sim-grid">
          <Field label="Event">
            <Select
              aria-label="Sample event"
              value={event}
              options={EventKindSchema.options.map((v) => ({
                value: v,
                label: v.replaceAll("_", " "),
              }))}
              onValueChange={(v) => setEvent(EventKindSchema.parse(v))}
            />
          </Field>
          {["tag_added", "tag_removed"].includes(event) && (
            <Field label="Changed tag">
              <Select
                aria-label="Sample changed tag"
                value={eventTagId}
                options={[
                  { value: "", label: "Choose tag" },
                  ...items
                    .filter((v) => v.definition.kind === "tag")
                    .map((v) => ({
                      value: v.id,
                      label: tagDisplayName(v, items),
                    })),
                ]}
                onValueChange={setEventTagId}
              />
            </Field>
          )}
          <Field label="Tags">
            <MultiSelect
              aria-label="Sample tags"
              value={tagIds}
              onValueChange={setTagIds}
              options={items
                .filter((v) => v.definition.kind === "tag")
                .map((v) => ({ value: v.id, label: tagDisplayName(v, items) }))}
            />
          </Field>
          <Field label="Status">
            <Select
              aria-label="Sample status"
              value={status}
              onValueChange={setStatus}
              options={["backlog", "active", "done", "canceled"].map((v) => ({
                value: v,
                label: v[0]!.toUpperCase() + v.slice(1),
              }))}
            />
          </Field>
          <Field label="Assignee">
            <Select
              aria-label="Sample assignee"
              value={assigneeId}
              onValueChange={setAssigneeId}
              options={[
                { value: "", label: "Unassigned" },
                ...(members.data ?? []).map((v) => ({
                  value: v.userId,
                  label: v.name,
                })),
              ]}
            />
          </Field>
        </div>
        <div className="wf-sim-actions">
          <Button
            variant="secondary"
            disabled={disabled || command.pending}
            onClick={() =>
              void command.run(
                `dry:${JSON.stringify({ tagIds, status, assigneeId, event, eventTagId })}`,
                async () => {
                  const response = await client.automation.dryRun({
                    organisationId: workspace.organisation.id,
                    id: item.id,
                    sample: {
                      event,
                      eventTagId: eventTagId || null,
                      tagIds,
                      status: status as
                        "backlog" | "active" | "done" | "canceled",
                      assigneeId: assigneeId
                        ? UserIdSchema.parse(assigneeId)
                        : null,
                    },
                  });
                  setResult(response);
                  return response;
                },
              )
            }
          >
            Dry-run
          </Button>
        </div>
        {result && (
          <div className="wf-sim-result" aria-live="polite">
            <p>{result.matches ? "Sample matches" : "Sample does not match"}</p>
            {result.problems.map((p, i) => (
              <p className="form-error" key={i}>
                {p.message}
              </p>
            ))}
            {result.effects.map((effect, i) => (
              <p key={i}>{effect}</p>
            ))}
          </div>
        )}
      </section>
      <CommandError error={command.error} />
    </div>
  );
}
