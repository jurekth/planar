import { Disclosure } from "@newfront/ui/components/primitives";
import { Checkbox } from "@newfront/ui/components/checkbox";
import { Button } from "@newfront/ui/components/button";
import { TriggerVersion } from "./trigger-version";
import { Input } from "@newfront/ui/components/input";
import { Textarea } from "@newfront/ui/components/textarea";
import { Select } from "@newfront/ui/components/select";
import { MultiSelect } from "@newfront/ui/components/multi-select";
import {
  CheckpointKindSchema,
  EventKindSchema,
  UserIdSchema,
  RepositoryIdSchema,
  type ConfigurationDefinition,
  type Configuration,
} from "@newfront/domain";
import {
  Field,
  NumberField,
  ResourceSelect,
  FilterFields,
  LimitFields,
} from "./fields";
export function DefinitionFields({
  value: d,
  onChange: set,
  items,
  members,
  repositories,
}: {
  value: ConfigurationDefinition;
  onChange: (d: ConfigurationDefinition) => void;
  items: Configuration[];
  members: { userId: string; name: string }[];
  repositories: { id: string; name: string }[];
}) {
  const memberOptions = members.map((m) => ({
    value: m.userId,
    label: m.name,
  }));
  return (
    <>
      <Field label="Name">
        <Input
          aria-label="Name"
          required
          maxLength={200}
          value={d.name}
          onChange={(e) => set({ ...d, name: e.target.value })}
        />
      </Field>
      <Field label="Description">
        <Textarea
          aria-label="Description"
          rows={2}
          maxLength={20000}
          value={d.description}
          onChange={(e) => set({ ...d, description: e.target.value })}
        />
      </Field>
      {(d.kind === "tag" || d.kind === "tag_group") && (
        <NumberField
          label="Order"
          min={0}
          value={d.order}
          onChange={(order) => set({ ...d, order })}
        />
      )}
      {d.kind === "tag_group" && (
        <label className="checkbox-row">
          <Checkbox
            checked={d.exclusive}
            onCheckedChange={(checked) => set({ ...d, exclusive: checked })}
          />
          One value per issue
        </label>
      )}
      {d.kind === "tag" && (
        <>
          <Field label="Group">
            <ResourceSelect
              label="Group"
              kind="tag_group"
              value={d.groupId}
              items={items}
              optional
              onChange={(v) => set({ ...d, groupId: v || null })}
            />
          </Field>
          <Field label="Presentation">
            <Select
              aria-label="Presentation"
              value={d.presentation.kind}
              options={[
                { value: "dot", label: "Color dot" },
                { value: "priority", label: "Priority icon" },
              ]}
              onValueChange={(v) =>
                set({
                  ...d,
                  presentation:
                    v === "priority"
                      ? { kind: "priority", level: 1 }
                      : { kind: "dot", color: null },
                })
              }
            />
          </Field>
          {d.presentation.kind === "dot" ? (
            <Field label="Color">
              <Input
                type="color"
                aria-label="Color"
                value={d.presentation.color ?? "#888888"}
                onChange={(e) =>
                  set({
                    ...d,
                    presentation: { kind: "dot", color: e.target.value },
                  })
                }
              />
              <Button
                variant="plain"
                type="button"
                className="tab-pill"
                onClick={() =>
                  set({ ...d, presentation: { kind: "dot", color: null } })
                }
              >
                Clear color
              </Button>
            </Field>
          ) : (
            <NumberField
              label="Priority level"
              min={0}
              max={4}
              value={d.presentation.level}
              onChange={(v) =>
                set({ ...d, presentation: { kind: "priority", level: v } })
              }
            />
          )}
        </>
      )}
      {d.kind === "agent" && (
        <>
          <Field label="Instructions">
            <Textarea
              aria-label="Instructions"
              rows={5}
              value={d.instructions}
              onChange={(e) => set({ ...d, instructions: e.target.value })}
            />
          </Field>
          <Field label="Admitted repositories">
            <MultiSelect
              aria-label="Admitted repositories"
              value={d.repositoryIds}
              options={repositories.map((v) => ({
                value: v.id,
                label: v.name,
              }))}
              onValueChange={(v) =>
                set({
                  ...d,
                  repositoryIds: v.map((v) => RepositoryIdSchema.parse(v)),
                })
              }
            />
          </Field>
        </>
      )}
      {d.kind === "policy" && (
        <>
          <FilterFields
            value={d.filter}
            onChange={(filter) => set({ ...d, filter })}
            items={items}
            members={members}
          />
          <Field label="Required checkpoints">
            <MultiSelect
              aria-label="Required checkpoints"
              value={d.checkpointKinds}
              options={CheckpointKindSchema.options.map((v) => ({
                value: v,
                label: v.replaceAll("_", " "),
              }))}
              onValueChange={(v) =>
                set({
                  ...d,
                  checkpointKinds: v.map((v) => CheckpointKindSchema.parse(v)),
                })
              }
            />
          </Field>
          <Field label="Approvers">
            <MultiSelect
              aria-label="Approvers"
              value={d.approverIds}
              options={memberOptions}
              onValueChange={(v) =>
                set({
                  ...d,
                  approverIds: v.map((v) => UserIdSchema.parse(v)),
                  unresolvedApprover: v.length
                    ? null
                    : (d.unresolvedApprover ?? "Specific"),
                })
              }
            />
          </Field>
          {d.unresolvedApprover && (
            <p role="status" className="form-error">
              Configure {d.unresolvedApprover} approvers
            </p>
          )}
        </>
      )}
      {d.kind === "trigger" && (
        <>
          <div className="trigger-sentence">
            <span>When</span>
            <Select
              aria-label="Event"
              value={d.event}
              options={EventKindSchema.options.map((v) => ({
                value: v,
                label: v.replaceAll("_", " "),
              }))}
              onValueChange={(v) =>
                set({ ...d, event: EventKindSchema.parse(v) })
              }
            />
            <span>run</span>
            <ResourceSelect
              label="Workflow"
              kind="workflow"
              value={d.workflowId}
              items={items}
              onChange={(workflowId) =>
                set({ ...d, workflowId, versionId: null })
              }
            />
          </div>
          <Field label="Status">
            <Select
              aria-label="Trigger status"
              value={d.status}
              options={["active", "paused", "failing"].map((v) => ({
                value: v,
                label: v,
              }))}
              onValueChange={(v) =>
                set({ ...d, status: v as "active" | "paused" | "failing" })
              }
            />
          </Field>
          <Disclosure title={<>And filter</>}>
            <FilterFields
              value={d.filter}
              onChange={(filter) => set({ ...d, filter })}
              items={items}
              members={members}
            />
          </Disclosure>
          {["tag_added", "tag_removed"].includes(d.event) && (
            <Field label="Event tag">
              <ResourceSelect
                label="Event tag"
                kind="tag"
                value={d.eventTagId}
                items={items}
                onChange={(eventTagId) => set({ ...d, eventTagId })}
              />
            </Field>
          )}
          {d.event === "schedule" && (
            <>
              <Field label="Schedule">
                <Input
                  aria-label="Schedule"
                  placeholder="0 9 * * 1-5"
                  value={d.schedule?.expression ?? ""}
                  onChange={(e) =>
                    set({
                      ...d,
                      schedule: {
                        expression: e.target.value,
                        timezone: d.schedule?.timezone ?? "UTC",
                      },
                    })
                  }
                />
              </Field>
              <Field label="Timezone">
                <Input
                  aria-label="Timezone"
                  value={d.schedule?.timezone ?? "UTC"}
                  onChange={(e) =>
                    set({
                      ...d,
                      schedule: {
                        expression: d.schedule?.expression ?? "",
                        timezone: e.target.value,
                      },
                    })
                  }
                />
              </Field>
            </>
          )}
          <Field label="Issue target">
            <Select
              aria-label="Issue target"
              value={d.target.kind}
              options={[
                { value: "event_issue", label: "Issue from event" },
                { value: "issue", label: "Specific issue" },
                { value: "create_issue", label: "Create an issue" },
              ]}
              onValueChange={(v) =>
                set({
                  ...d,
                  target:
                    v === "issue"
                      ? { kind: "issue", issueId: "" }
                      : v === "create_issue"
                        ? { kind: "create_issue", title: "New issue" }
                        : { kind: "event_issue" },
                })
              }
            />
          </Field>
          {d.target.kind === "issue" && (
            <Field label="Issue ID">
              <Input
                aria-label="Issue ID"
                value={d.target.issueId}
                onChange={(e) =>
                  set({
                    ...d,
                    target: { kind: "issue", issueId: e.target.value },
                  })
                }
              />
            </Field>
          )}
          {d.target.kind === "create_issue" && (
            <Field label="Issue title">
              <Input
                aria-label="Issue title"
                value={d.target.title}
                onChange={(e) =>
                  set({
                    ...d,
                    target: { kind: "create_issue", title: e.target.value },
                  })
                }
              />
            </Field>
          )}
          <Disclosure title={<>Advanced</>}>
            <TriggerVersion value={d} onChange={set} />
            <LimitFields
              value={d.limits}
              onChange={(limits) => set({ ...d, limits })}
            />
            <Field label="Owner">
              <Select
                aria-label="Owner"
                value={d.ownerId ?? ""}
                options={[{ value: "", label: "None" }, ...memberOptions]}
                onValueChange={(v) =>
                  set({ ...d, ownerId: v ? UserIdSchema.parse(v) : null })
                }
              />
            </Field>
            <Field label="Notify">
              <MultiSelect
                aria-label="Notify"
                value={d.notifyUserIds}
                options={memberOptions}
                onValueChange={(v) =>
                  set({
                    ...d,
                    notifyUserIds: v.map((v) => UserIdSchema.parse(v)),
                  })
                }
              />
            </Field>
            <Field label="Repository">
              <Select
                aria-label="Event repository"
                value={d.repositoryId ?? ""}
                options={[
                  { value: "", label: "All repositories" },
                  ...repositories.map((v) => ({ value: v.id, label: v.name })),
                ]}
                onValueChange={(v) =>
                  set({
                    ...d,
                    repositoryId: v ? RepositoryIdSchema.parse(v) : null,
                  })
                }
              />
            </Field>
          </Disclosure>
          <p className="product-note">
            Event dispatch is unavailable. This saves trigger configuration.
          </p>
        </>
      )}
    </>
  );
}
