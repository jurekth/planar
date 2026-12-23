import { Disclosure } from "@newfront/ui/components/primitives";
import { DialogBody, DialogProperties } from "@newfront/ui/components/dialog";
import { Input } from "@newfront/ui/components/input";
import { Textarea } from "@newfront/ui/components/textarea";
import { Select } from "@newfront/ui/components/select";
import { MultiSelect } from "@newfront/ui/components/multi-select";
import { PropertyChip } from "@newfront/ui/components/property-chip";
import {
  AgentsIcon,
  BranchIcon,
  CheckIcon,
  LabelIcon,
  LinkIcon,
  RepositoriesIcon,
  ShieldCheckIcon,
  TriggerIcon,
  UserIcon,
  WorkflowIcon,
} from "@newfront/ui/components/icons";
import {
  CheckpointKindSchema,
  EventKindSchema,
  UserIdSchema,
  RepositoryIdSchema,
  type ConfigurationDefinition,
  type Configuration,
} from "@newfront/domain";
import { TriggerVersion } from "./trigger-version";
import {
  Field,
  FilterPills,
  LimitFields,
  PillNumber,
  ResourceSelect,
} from "./fields";

const titlePlaceholders: Record<ConfigurationDefinition["kind"], string> = {
  tag: "Tag name",
  tag_group: "Group name",
  workflow: "Workflow name",
  trigger: "Trigger name",
  agent: "Agent name",
  project: "Project name",
  policy: "Policy name",
};
const statusOptions = ["active", "paused", "failing"].map((v) => ({
  value: v,
  label: v[0]!.toUpperCase() + v.slice(1),
}));
const targetOptions = [
  { value: "event_issue", label: "Issue from event" },
  { value: "issue", label: "Specific issue" },
  { value: "create_issue", label: "Create an issue" },
];
function Section({
  title,
  children,
}: {
  title: string;
  children: React.ReactNode;
}) {
  return (
    <section className="dialog-section">
      <h3>{title}</h3>
      {children}
    </section>
  );
}
/**
 * Fields for every configuration kind in Linear's compose layout: title and
 * description in the body, secondary values as property chips, and bulkier
 * trigger and policy settings in titled sections below.
 */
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
      <DialogBody>
        <Input
          variant="title"
          data-autofocus
          aria-label="Name"
          placeholder={titlePlaceholders[d.kind]}
          required
          maxLength={200}
          value={d.name}
          onChange={(e) => set({ ...d, name: e.target.value })}
        />
        <Textarea
          variant="plain"
          aria-label="Description"
          placeholder="Add description…"
          rows={2}
          maxLength={20000}
          value={d.description}
          onChange={(e) => set({ ...d, description: e.target.value })}
        />
      </DialogBody>
      {d.kind === "tag_group" && (
        <DialogProperties>
          <PropertyChip
            icon={d.exclusive ? <CheckIcon /> : <LabelIcon />}
            aria-pressed={d.exclusive}
            data-pressed={d.exclusive ? "" : undefined}
            onClick={() => set({ ...d, exclusive: !d.exclusive })}
          >
            One value per issue
          </PropertyChip>
          <PillNumber
            label="Order"
            value={d.order}
            onChange={(order) => set({ ...d, order })}
          />
        </DialogProperties>
      )}
      {d.kind === "tag" && (
        <DialogProperties>
          <ResourceSelect
            variant="pill"
            icon={<LabelIcon />}
            placeholder="Group"
            label="Group"
            kind="tag_group"
            value={d.groupId}
            items={items}
            optional
            onChange={(v) => set({ ...d, groupId: v || null })}
          />
          <Select
            variant="pill"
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
          {d.presentation.kind === "dot" ? (
            <label className="ui-pill pill-color">
              <input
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
              {d.presentation.color ?? "No color"}
              {d.presentation.color && (
                <button
                  type="button"
                  className="pill-clear"
                  aria-label="Clear color"
                  onClick={(e) => {
                    e.preventDefault();
                    set({
                      ...d,
                      presentation: { kind: "dot", color: null },
                    });
                  }}
                >
                  ×
                </button>
              )}
            </label>
          ) : (
            <PillNumber
              label="Level"
              min={0}
              max={4}
              value={d.presentation.level}
              onChange={(v) =>
                set({ ...d, presentation: { kind: "priority", level: v } })
              }
            />
          )}
          <PillNumber
            label="Order"
            value={d.order}
            onChange={(order) => set({ ...d, order })}
          />
        </DialogProperties>
      )}
      {d.kind === "agent" && (
        <>
          <DialogProperties>
            <MultiSelect
              variant="pill"
              icon={<RepositoriesIcon />}
              placeholder="Repositories"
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
          </DialogProperties>
          <div className="dialog-sections">
            <Section title="Instructions">
              <Textarea
                aria-label="Instructions"
                placeholder="What this agent should do and avoid"
                rows={5}
                value={d.instructions}
                onChange={(e) => set({ ...d, instructions: e.target.value })}
              />
            </Section>
            <Section title="Model">
              <div className="inline-controls">
                <Input
                  aria-label="Model provider"
                  placeholder="Provider"
                  value={d.model.provider}
                  onChange={(e) =>
                    set({
                      ...d,
                      model: { ...d.model, provider: e.target.value },
                    })
                  }
                />
                <Input
                  aria-label="Model"
                  placeholder="Model"
                  value={d.model.model}
                  onChange={(e) =>
                    set({ ...d, model: { ...d.model, model: e.target.value } })
                  }
                />
              </div>
            </Section>
          </div>
        </>
      )}
      {d.kind === "policy" && (
        <>
          <DialogProperties>
            <MultiSelect
              variant="pill"
              icon={<ShieldCheckIcon />}
              placeholder="Checkpoints"
              aria-label="Required checkpoints"
              value={d.checkpointKinds}
              options={CheckpointKindSchema.options.map((v) => ({
                value: v,
                label: v[0]!.toUpperCase() + v.slice(1).replaceAll("_", " "),
              }))}
              onValueChange={(v) =>
                set({
                  ...d,
                  checkpointKinds: v.map((v) => CheckpointKindSchema.parse(v)),
                })
              }
            />
            <MultiSelect
              variant="pill"
              icon={<UserIcon />}
              placeholder="Approvers"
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
          </DialogProperties>
          <div className="dialog-sections">
            {d.unresolvedApprover && (
              <p role="status" className="form-error">
                Configure {d.unresolvedApprover} approvers
              </p>
            )}
            <Section title="Applies to issues matching">
              <FilterPills
                value={d.filter}
                onChange={(filter) => set({ ...d, filter })}
                items={items}
                members={members}
              />
            </Section>
          </div>
        </>
      )}
      {d.kind === "trigger" && (
        <>
          <DialogProperties>
            <Select
              variant="pill"
              icon={<TriggerIcon />}
              aria-label="Trigger status"
              value={d.status}
              options={statusOptions}
              onValueChange={(v) =>
                set({ ...d, status: v as "active" | "paused" | "failing" })
              }
            />
            <Select
              variant="pill"
              icon={<LinkIcon />}
              aria-label="Issue target"
              value={d.target.kind}
              options={targetOptions}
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
            <Select
              variant="pill"
              icon={<BranchIcon />}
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
          </DialogProperties>
          <div className="dialog-sections">
            <Section title="When">
              <div className="trigger-sentence">
                <Select
                  variant="pill"
                  icon={<TriggerIcon />}
                  aria-label="Event"
                  value={d.event}
                  options={EventKindSchema.options.map((v) => ({
                    value: v,
                    label:
                      v[0]!.toUpperCase() + v.slice(1).replaceAll("_", " "),
                  }))}
                  onValueChange={(v) =>
                    set({ ...d, event: EventKindSchema.parse(v) })
                  }
                />
                <span>run</span>
                <ResourceSelect
                  variant="pill"
                  icon={<WorkflowIcon />}
                  placeholder="Workflow"
                  label="Workflow"
                  kind="workflow"
                  value={d.workflowId}
                  items={items}
                  onChange={(workflowId) =>
                    set({ ...d, workflowId, versionId: null })
                  }
                />
                {["tag_added", "tag_removed"].includes(d.event) && (
                  <ResourceSelect
                    variant="pill"
                    icon={<LabelIcon />}
                    placeholder="Tag"
                    label="Event tag"
                    kind="tag"
                    value={d.eventTagId}
                    items={items}
                    onChange={(eventTagId) => set({ ...d, eventTagId })}
                  />
                )}
              </div>
              {d.event === "schedule" && (
                <div className="form-grid">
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
                </div>
              )}
            </Section>
            <Section title="Only when issue matches">
              <FilterPills
                value={d.filter}
                onChange={(filter) => set({ ...d, filter })}
                items={items}
                members={members}
              />
            </Section>
            {d.target.kind === "issue" && (
              <Section title="Target issue">
                <Input
                  aria-label="Issue ID"
                  placeholder="Issue ID"
                  value={d.target.issueId}
                  onChange={(e) =>
                    set({
                      ...d,
                      target: { kind: "issue", issueId: e.target.value },
                    })
                  }
                />
              </Section>
            )}
            {d.target.kind === "create_issue" && (
              <Section title="New issue title">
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
              </Section>
            )}
            <Disclosure title="Advanced">
              <div className="dialog-advanced">
                <TriggerVersion value={d} onChange={set} />
                <LimitFields
                  value={d.limits}
                  onChange={(limits) => set({ ...d, limits })}
                />
                <div className="dialog-chip-row">
                  <Select
                    variant="pill"
                    icon={<AgentsIcon />}
                    aria-label="Owner"
                    value={d.ownerId ?? ""}
                    options={[
                      { value: "", label: "No owner" },
                      ...memberOptions,
                    ]}
                    onValueChange={(v) =>
                      set({ ...d, ownerId: v ? UserIdSchema.parse(v) : null })
                    }
                  />
                  <MultiSelect
                    variant="pill"
                    icon={<UserIcon />}
                    placeholder="Notify"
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
                </div>
              </div>
            </Disclosure>
          </div>
        </>
      )}
    </>
  );
}
