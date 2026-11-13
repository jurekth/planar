import { Input } from "@newfront/ui/components/input";
import { Textarea } from "@newfront/ui/components/textarea";
import { Select } from "@newfront/ui/components/select";
import { MultiSelect } from "@newfront/ui/components/multi-select";
import { Button } from "@newfront/ui/components/button";
import {
  CheckpointKindSchema,
  IssueStatusSchema,
  EventKindSchema,
  RepositoryIdSchema,
  UserIdSchema,
  emptyIssueFilter,
  type WorkflowNode,
  type WorkflowGraph,
  type Configuration,
  type ActionSchema,
  type OutputSchema,
} from "@newfront/domain";
import type { z } from "zod";
import {
  Field,
  NumberField,
  FilterFields,
  ResourceSelect,
  ResourceMulti,
} from "./fields";
export function newNode(
  kind: WorkflowNode["kind"],
  items: Configuration[],
): WorkflowNode {
  const base = {
    id: crypto.randomUUID(),
    name: kind[0]!.toUpperCase() + kind.slice(1),
    maxIterations: null,
  };
  switch (kind) {
    case "agent":
      return {
        ...base,
        kind,
        agentId: items.find((i) => i.definition.kind === "agent")?.id ?? "",
        instructions: "",
        repositoryIds: [],
        outputs: [],
      };
    case "checkpoint":
      return {
        ...base,
        kind,
        checkpointKind: "decision",
        policyIds: [],
        prompt: "",
      };
    case "condition":
      return {
        ...base,
        kind,
        condition: { kind: "issue", filter: emptyIssueFilter },
      };
    case "action":
      return { ...base, kind, action: { kind: "add_tags", tagIds: [] } };
    case "wait":
      return {
        ...base,
        kind,
        wait: { kind: "duration", seconds: 60 },
        deadlineSeconds: 3600,
      };
    case "end":
      return { ...base, kind, outcome: "succeeded" };
  }
}
export function Outputs({
  value,
  onChange,
  label = "Outputs",
}: {
  value: z.infer<typeof OutputSchema>[];
  onChange: (v: z.infer<typeof OutputSchema>[]) => void;
  label?: string;
}) {
  return (
    <fieldset className="output-fields">
      <legend>{label}</legend>
      {value.map((v, index) => (
        <div className="inline-controls" key={index}>
          <Input
            aria-label={`${label} name ${index + 1}`}
            value={v.name}
            placeholder="Name"
            onChange={(e) =>
              onChange(
                value.map((o, i) =>
                  i === index ? { ...o, name: e.target.value } : o,
                ),
              )
            }
          />
          <Select
            aria-label={`${label} type ${index + 1}`}
            value={v.type}
            options={["string", "number", "boolean"].map((v) => ({
              value: v,
              label: v,
            }))}
            onValueChange={(v) =>
              onChange(
                value.map((o, i) =>
                  i === index
                    ? { ...o, type: v as "string" | "number" | "boolean" }
                    : o,
                ),
              )
            }
          />
          <Button
            variant="plain"
            type="button"
            aria-label={`Remove ${label.toLowerCase()} ${index + 1}`}
            className="icon-button"
            onClick={() => onChange(value.filter((_, i) => i !== index))}
          >
            ×
          </Button>
        </div>
      ))}
      <Button
        variant="ghost"
        onClick={() => onChange([...value, { name: "", type: "string" }])}
      >
        Add {label.toLowerCase().replace(/s$/, "")}
      </Button>
    </fieldset>
  );
}
function ActionFields({
  value: a,
  onChange: set,
  items,
  members,
  repositories,
}: {
  value: z.infer<typeof ActionSchema>;
  onChange: (v: z.infer<typeof ActionSchema>) => void;
  items: Configuration[];
  members: { userId: string; name: string }[];
  repositories: { id: string; name: string }[];
}) {
  const kinds = [
    "add_tags",
    "remove_tags",
    "set_status",
    "assign",
    "delegate",
    "comment",
    "open_pr",
    "update_pr",
    "merge",
    "ci",
    "notify",
    "webhook",
  ];
  function change(kind: string) {
    switch (kind) {
      case "add_tags":
      case "remove_tags":
        set({ kind, tagIds: [] });
        break;
      case "set_status":
        set({ kind, status: "active" });
        break;
      case "assign":
        set({ kind, userId: null });
        break;
      case "delegate":
        set({ kind, agentId: null });
        break;
      case "comment":
        set({ kind, body: "" });
        break;
      case "open_pr":
        set({
          kind,
          repositoryId: null,
          title: "",
        });
        break;
      case "update_pr":
        set({
          kind,
          repositoryId: null,
        });
        break;
      case "merge":
      case "ci":
        set({ kind, repositoryId: null });
        break;
      case "notify":
        set({ kind, userIds: [], message: "" });
        break;
      case "webhook":
        set({ kind, url: "" });
    }
  }
  return (
    <>
      <Field label="Action">
        <Select
          aria-label="Action"
          value={a.kind}
          options={kinds.map((v) => ({
            value: v,
            label: v.replaceAll("_", " "),
          }))}
          onValueChange={change}
        />
      </Field>
      {(a.kind === "add_tags" || a.kind === "remove_tags") && (
        <Field label="Tags">
          <ResourceMulti
            label="Action tags"
            kind="tag"
            items={items}
            value={a.tagIds}
            onChange={(tagIds) => set({ ...a, tagIds })}
          />
        </Field>
      )}
      {a.kind === "set_status" && (
        <Field label="Status">
          <Select
            aria-label="Action status"
            value={a.status}
            options={IssueStatusSchema.options.map((v) => ({
              value: v,
              label: v,
            }))}
            onValueChange={(v) =>
              set({ ...a, status: IssueStatusSchema.parse(v) })
            }
          />
        </Field>
      )}
      {a.kind === "assign" && (
        <Field label="Assignee">
          <Select
            aria-label="Action assignee"
            value={a.userId ?? ""}
            options={[
              { value: "", label: "Unassigned" },
              ...members.map((v) => ({ value: v.userId, label: v.name })),
            ]}
            onValueChange={(v) =>
              set({ ...a, userId: v ? UserIdSchema.parse(v) : null })
            }
          />
        </Field>
      )}
      {a.kind === "delegate" && (
        <Field label="Agent">
          <ResourceSelect
            label="Action agent"
            kind="agent"
            items={items}
            value={a.agentId}
            optional
            onChange={(agentId) => set({ ...a, agentId: agentId || null })}
          />
        </Field>
      )}
      {a.kind === "comment" && (
        <Field label="Comment">
          <Textarea
            aria-label="Action comment"
            value={a.body}
            onChange={(e) => set({ ...a, body: e.target.value })}
          />
        </Field>
      )}
      {"repositoryId" in a && (
        <Field label="Repository">
          <Select
            aria-label="Action repository"
            value={a.repositoryId ?? ""}
            options={[
              { value: "", label: "Choose repository" },
              ...repositories.map((v) => ({ value: v.id, label: v.name })),
            ]}
            onValueChange={(v) => {
              set({
                ...a,
                repositoryId: v ? RepositoryIdSchema.parse(v) : null,
              });
            }}
          />
        </Field>
      )}
      {a.kind === "open_pr" && (
        <Field label="PR title">
          <Input
            aria-label="PR title"
            value={a.title}
            onChange={(e) => set({ ...a, title: e.target.value })}
          />
        </Field>
      )}
      {a.kind === "notify" && (
        <>
          <Field label="Recipients">
            <MultiSelect
              aria-label="Recipients"
              value={a.userIds}
              options={members.map((v) => ({ value: v.userId, label: v.name }))}
              onValueChange={(v) =>
                set({ ...a, userIds: v.map((v) => UserIdSchema.parse(v)) })
              }
            />
          </Field>
          <Field label="Message">
            <Textarea
              aria-label="Notification message"
              value={a.message}
              onChange={(e) => set({ ...a, message: e.target.value })}
            />
          </Field>
        </>
      )}
      {a.kind === "webhook" && (
        <Field label="Webhook URL">
          <Input
            aria-label="Webhook URL"
            type="url"
            value={a.url}
            onChange={(e) => set({ ...a, url: e.target.value })}
          />
        </Field>
      )}
    </>
  );
}
export function NodeFields({
  value: n,
  onChange: set,
  items,
  members,
  repositories,
  graph,
}: {
  value: WorkflowNode;
  onChange: (v: WorkflowNode) => void;
  items: Configuration[];
  members: { userId: string; name: string }[];
  repositories: { id: string; name: string }[];
  graph: WorkflowGraph;
}) {
  const locked = n.kind === "checkpoint" && n.policyIds.length > 0;
  return (
    <>
      <Field label="Step name">
        <Input
          aria-label="Step name"
          value={n.name}
          maxLength={200}
          onChange={(e) => set({ ...n, name: e.target.value })}
        />
      </Field>
      {locked && (
        <p className="product-note">
          Required by{" "}
          {n.kind === "checkpoint"
            ? n.policyIds
                .map(
                  (id) =>
                    items.find((v) => v.id === id)?.definition.name ?? "policy",
                )
                .join(", ")
            : "policy"}
          . Checkpoint kind and policy references are locked.
        </p>
      )}
      <Field label="Iteration bound">
        <Input
          aria-label="Iteration bound"
          type="number"
          min={1}
          max={100}
          value={n.maxIterations ?? ""}
          placeholder="No cycle"
          onChange={(e) =>
            set({
              ...n,
              maxIterations: e.target.value ? Number(e.target.value) : null,
            })
          }
        />
      </Field>
      {n.kind === "agent" && (
        <>
          <Field label="Agent">
            <ResourceSelect
              label="Step agent"
              kind="agent"
              items={items}
              value={n.agentId}
              onChange={(agentId) => set({ ...n, agentId })}
            />
          </Field>
          <Field label="Instructions">
            <Textarea
              aria-label="Step instructions"
              rows={5}
              value={n.instructions}
              onChange={(e) => set({ ...n, instructions: e.target.value })}
            />
          </Field>
          <Field label="Admitted repositories">
            <MultiSelect
              aria-label="Step repositories"
              value={n.repositoryIds}
              options={repositories.map((v) => ({
                value: v.id,
                label: v.name,
              }))}
              onValueChange={(v) =>
                set({
                  ...n,
                  repositoryIds: v.map((v) => RepositoryIdSchema.parse(v)),
                })
              }
            />
          </Field>
          <Outputs
            value={n.outputs}
            onChange={(outputs) => set({ ...n, outputs })}
          />
        </>
      )}
      {n.kind === "checkpoint" && (
        <>
          <Field label="Checkpoint">
            <Select
              aria-label="Checkpoint kind"
              disabled={locked}
              value={n.checkpointKind}
              options={CheckpointKindSchema.options.map((v) => ({
                value: v,
                label: v.replaceAll("_", " "),
              }))}
              onValueChange={(v) =>
                set({ ...n, checkpointKind: CheckpointKindSchema.parse(v) })
              }
            />
          </Field>
          {
            <Field label="Policies">
              <ResourceMulti
                label="Step policies"
                kind="policy"
                items={items}
                value={n.policyIds}
                onChange={(policyIds) =>
                  set({
                    ...n,
                    policyIds: locked
                      ? [...new Set([...n.policyIds, ...policyIds])]
                      : policyIds,
                  })
                }
              />
            </Field>
          }
          <Field label="Prompt">
            <Textarea
              aria-label="Checkpoint prompt"
              value={n.prompt}
              rows={4}
              onChange={(e) => set({ ...n, prompt: e.target.value })}
            />
          </Field>
        </>
      )}
      {n.kind === "action" && (
        <ActionFields
          value={n.action}
          onChange={(action) => set({ ...n, action })}
          items={items}
          members={members}
          repositories={repositories}
        />
      )}
      {n.kind === "condition" && (
        <>
          <Field label="Condition">
            <Select
              aria-label="Condition source"
              value={n.condition.kind}
              options={[
                { value: "issue", label: "Issue fields and tags" },
                { value: "output", label: "Step output" },
              ]}
              onValueChange={(v) =>
                set({
                  ...n,
                  condition:
                    v === "issue"
                      ? { kind: "issue", filter: emptyIssueFilter }
                      : { kind: "output", nodeId: "", output: "", equals: "" },
                })
              }
            />
          </Field>
          {n.condition.kind === "issue" ? (
            <FilterFields
              value={n.condition.filter}
              onChange={(filter) =>
                set({ ...n, condition: { kind: "issue", filter } })
              }
              items={items}
              members={members}
            />
          ) : (
            <>
              <Field label="Output">
                <Select
                  aria-label="Output variable"
                  value={`${n.condition.nodeId}:${n.condition.output}`}
                  options={[
                    { value: ":", label: "Choose output" },
                    ...graph.nodes.flatMap((v) =>
                      v.kind === "agent"
                        ? v.outputs.map((o) => ({
                            value: `${v.id}:${o.name}`,
                            label: `${v.name} · ${o.name}`,
                          }))
                        : [],
                    ),
                  ]}
                  onValueChange={(v) => {
                    const [nodeId = "", output = ""] = v.split(":");
                    const producer = graph.nodes.find((v) => v.id === nodeId),
                      o =
                        producer?.kind === "agent"
                          ? producer.outputs.find((v) => v.name === output)
                          : null;
                    set({
                      ...n,
                      condition: {
                        kind: "output",
                        nodeId,
                        output,
                        equals:
                          o?.type === "boolean"
                            ? true
                            : o?.type === "number"
                              ? 0
                              : "",
                      },
                    });
                  }}
                />
              </Field>
              <Field label="Equals">
                <Input
                  aria-label="Output equals"
                  value={String(n.condition.equals)}
                  onChange={(e) => {
                    if (n.condition.kind === "output")
                      set({
                        ...n,
                        condition: {
                          ...n.condition,
                          equals:
                            typeof n.condition.equals === "boolean"
                              ? e.target.value === "true"
                              : typeof n.condition.equals === "number"
                                ? Number(e.target.value)
                                : e.target.value,
                        },
                      });
                  }}
                />
              </Field>
            </>
          )}
        </>
      )}
      {n.kind === "wait" && (
        <>
          <Field label="Wait for">
            <Select
              aria-label="Wait kind"
              value={n.wait.kind}
              options={[
                { value: "duration", label: "Duration" },
                { value: "event", label: "Correlated event" },
              ]}
              onValueChange={(v) =>
                set({
                  ...n,
                  wait:
                    v === "event"
                      ? {
                          kind: "event",
                          event: "run_finished",
                          correlationKey: "",
                        }
                      : { kind: "duration", seconds: 60 },
                })
              }
            />
          </Field>
          {n.wait.kind === "duration" ? (
            <NumberField
              label="Duration (seconds)"
              value={n.wait.seconds}
              max={2592000}
              onChange={(seconds) =>
                set({ ...n, wait: { kind: "duration", seconds } })
              }
            />
          ) : (
            <>
              <Field label="Event">
                <Select
                  aria-label="Wait event"
                  value={n.wait.event}
                  options={EventKindSchema.options.map((v) => ({
                    value: v,
                    label: v.replaceAll("_", " "),
                  }))}
                  onValueChange={(v) => {
                    if (n.wait.kind === "event")
                      set({
                        ...n,
                        wait: { ...n.wait, event: EventKindSchema.parse(v) },
                      });
                  }}
                />
              </Field>
              <Field label="Correlation key">
                <Input
                  aria-label="Correlation key"
                  value={n.wait.correlationKey}
                  onChange={(e) => {
                    if (n.wait.kind === "event")
                      set({
                        ...n,
                        wait: { ...n.wait, correlationKey: e.target.value },
                      });
                  }}
                />
              </Field>
            </>
          )}
          <NumberField
            label="Deadline (seconds)"
            value={n.deadlineSeconds}
            max={2592000}
            onChange={(deadlineSeconds) => set({ ...n, deadlineSeconds })}
          />
        </>
      )}
      {n.kind === "end" && (
        <Field label="Outcome">
          <Select
            aria-label="End outcome"
            value={n.outcome}
            options={["succeeded", "failed", "canceled", "skipped"].map(
              (v) => ({ value: v, label: v }),
            )}
            onValueChange={(v) =>
              set({
                ...n,
                outcome: v as "succeeded" | "failed" | "canceled" | "skipped",
              })
            }
          />
        </Field>
      )}
    </>
  );
}
