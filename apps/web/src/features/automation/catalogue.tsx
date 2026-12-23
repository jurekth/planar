import { Menu } from "@newfront/ui/components/primitives";
import { SimulationPanel } from "./simulation-panel";
import { useState, type ReactNode } from "react";
import { Link } from "@tanstack/react-router";
import {
  AgentsIcon,
  CloseIcon,
  EllipsisIcon,
  LabelIcon,
  PencilIcon,
  PlusIcon,
  ProjectsIcon,
  ShieldCheckIcon,
  TrashIcon,
  TriggerIcon,
  WorkflowIcon,
} from "@newfront/ui/components/icons";
import {
  ConfigurationDefinitionSchema,
  defaultLimits,
  emptyIssueFilter,
  defaultAgentModel,
  parallelAgentGraph,
  type Configuration,
  type ConfigurationDefinition,
  type UserId,
} from "@newfront/domain";
import { Select } from "@newfront/ui/components/select";
import { Field } from "./fields";
import { Button, IconButton } from "@newfront/ui/components/button";
import {
  Dialog,
  DialogFooter,
  DialogForm,
} from "@newfront/ui/components/dialog";
import { EmptyState } from "@newfront/ui/components/presentation";
import "./catalogue.css";
import { ViewHeader } from "@/components/view-layout";
import { PageLoading, QueryFailure } from "@/components/page-state";
import { useProductWorkspace } from "@/features/workspace";
import {
  useCommand,
  useConfiguration,
  useMembers,
  useOverview,
} from "@/features/work/data";
import { CommandError, TagLabel } from "@/features/work/shared";
import { client } from "@/utils/orpc";
import { DefinitionFields } from "./definition-fields";
import { WorkflowRunSummary } from "./workflow-run-summary";
/** `ownerId` is the member creating it; new triggers act for them. */
export function newDefinition(
  kind: ConfigurationDefinition["kind"],
  ownerId: UserId,
): ConfigurationDefinition {
  const basic = { name: "", description: "" };
  switch (kind) {
    case "tag":
      return {
        ...basic,
        kind,
        order: 0,
        groupId: null,
        presentation: { kind: "dot", color: null },
      };
    case "tag_group":
      return { ...basic, kind, order: 0, exclusive: false };
    case "agent":
      return {
        ...basic,
        kind,
        instructions: "",
        repositoryIds: [],
        model: defaultAgentModel,
        mcpServers: [],
      };
    case "project":
      return { ...basic, kind };
    case "policy":
      return {
        ...basic,
        kind,
        filter: emptyIssueFilter,
        checkpointKinds: ["review"],
        approverIds: [],
        unresolvedApprover: null,
      };
    case "trigger":
      return {
        ...basic,
        kind,
        event: "manual",
        filter: emptyIssueFilter,
        workflowId: "",
        versionId: null,
        status: "paused",
        target: { kind: "event_issue" },
        schedule: null,
        repositoryId: null,
        eventTagId: null,
        limits: defaultLimits,
        ownerId,
        notifyUserIds: [],
      };
    case "workflow": {
      const start = crypto.randomUUID(),
        end = crypto.randomUUID();
      return {
        ...basic,
        kind,
        graph: {
          outputs: [],
          nodes: [
            {
              id: start,
              kind: "start",
              name: "Start",
              parameters: [],
              maxIterations: null,
              position: null,
            },
            {
              id: end,
              kind: "end",
              name: "Done",
              outcome: "succeeded",
              inputs: [],
              maxIterations: null,
              position: null,
            },
          ],
          edges: [
            { id: crypto.randomUUID(), from: start, to: end, outcome: "next" },
          ],
        },
        limits: defaultLimits,
      };
    }
  }
}
const labels: Record<ConfigurationDefinition["kind"], string> = {
  tag: "Tags",
  tag_group: "Tag groups",
  workflow: "Workflows",
  trigger: "Triggers",
  agent: "Agents",
  project: "Projects",
  policy: "Checkpoint policies",
};
const emptyDescriptions: Record<ConfigurationDefinition["kind"], string> = {
  tag: "Tags classify issues and start triggers.",
  tag_group: "Groups organise related tags.",
  workflow: "Workflows define the steps agents follow.",
  trigger: "Triggers start workflows from events.",
  agent: "Agents carry out workflow steps.",
  project: "Projects group related issues.",
  policy: "Policies require approval at checkpoints.",
};
const resourceIcons = {
  workflow: WorkflowIcon,
  trigger: TriggerIcon,
  agent: AgentsIcon,
  project: ProjectsIcon,
  tag: LabelIcon,
  tag_group: LabelIcon,
  policy: ShieldCheckIcon,
};
export function Catalogue({
  kind,
  breadcrumb,
}: {
  kind: ConfigurationDefinition["kind"];
  breadcrumb?: ReactNode;
}) {
  const query = useConfiguration(),
    command = useCommand(),
    overview = useOverview(),
    { workspace, identity } = useProductWorkspace();
  const [edit, setEdit] = useState<
      Configuration | ConfigurationDefinition | null
    >(null),
    [message, setMessage] = useState(""),
    [simulation, setSimulation] = useState<Configuration | null>(null);
  if (query.isPending)
    return <PageLoading label={`Loading ${labels[kind].toLowerCase()}`} />;
  if (query.isError)
    return (
      <QueryFailure error={query.error} onRetry={() => void query.refetch()} />
    );
  const unsorted = query.data.items.filter(
    (v) =>
      v.definition.kind === kind ||
      (kind === "tag" && v.definition.kind === "tag_group"),
  );
  const groups = query.data.items
    .filter((v) => v.definition.kind === "tag_group")
    .sort((a, b) =>
      a.definition.kind === "tag_group" && b.definition.kind === "tag_group"
        ? a.definition.order - b.definition.order
        : 0,
    );
  const rank = (item: Configuration) =>
    item.definition.kind === "tag_group"
      ? groups.findIndex((g) => g.id === item.id)
      : item.definition.kind === "tag" && item.definition.groupId
        ? groups.findIndex(
            (g) =>
              g.id ===
              (item.definition.kind === "tag" ? item.definition.groupId : null),
          )
        : groups.length;
  const items =
    kind === "tag"
      ? [...unsorted].sort(
          (a, b) =>
            rank(a) - rank(b) ||
            (a.definition.kind === "tag_group"
              ? -1
              : b.definition.kind === "tag_group"
                ? 1
                : 0) ||
            ("order" in a.definition && "order" in b.definition
              ? a.definition.order - b.definition.order
              : a.definition.name.localeCompare(b.definition.name)),
        )
      : unsorted;
  const canWrite =
    workspace.role !== "viewer" &&
    (kind !== "policy" || workspace.role === "owner");
  const ResourceIcon = resourceIcons[kind];
  return (
    <section className="catalogue-page" data-kind={kind}>
      <ViewHeader
        title={labels[kind]}
        subtitle={items.filter((v) => v.definition.kind === kind).length}
        breadcrumb={breadcrumb}
        actions={
          canWrite && (
            <>
              {kind === "tag" && (
                <Button
                  variant="ghost"
                  onClick={() =>
                    setEdit(newDefinition("tag_group", identity.id))
                  }
                >
                  New group
                </Button>
              )}
              <Button onClick={() => setEdit(newDefinition(kind, identity.id))}>
                <PlusIcon size={14} />
                New {kind.replaceAll("_", " ")}
              </Button>
            </>
          )
        }
      />
      {(command.error || message) && (
        <div className="catalogue-notices">
          <CommandError error={command.error} />
          {message && (
            <p role="status" className="form-error">
              {message}
            </p>
          )}
        </div>
      )}
      {items.length === 0 ? (
        <EmptyState
          icon={<ResourceIcon size={28} />}
          title={`No ${labels[kind].toLowerCase()} yet`}
          description={emptyDescriptions[kind]}
        />
      ) : (
        <div className={simulation ? "catalogue-with-panel" : ""}>
          <div className="configuration-list">
            <div className="collection-columns" aria-hidden="true">
              <span>Name</span>
              <span>Updated</span>
              <span />
            </div>
            {items.map((item) => (
              <div
                className={`automation-row ${item.definition.kind === "tag_group" ? "configuration-group" : ""}`}
                key={item.id}
              >
                {(() => {
                  const Icon = resourceIcons[item.definition.kind];
                  return (
                    <span className="resource-icon">
                      <Icon size={16} />
                    </span>
                  );
                })()}
                <div className="automation-row-info">
                  {item.definition.kind === "workflow" ? (
                    <Link
                      to="/workflows/$workflowId"
                      params={{ workflowId: item.id }}
                    >
                      {item.definition.name}
                    </Link>
                  ) : item.definition.kind === "project" ? (
                    <Link
                      to="/projects/$projectId"
                      params={{ projectId: item.id }}
                    >
                      {item.definition.name}
                    </Link>
                  ) : item.definition.kind === "tag" ? (
                    canWrite ? (
                      <button
                        className="resource-name"
                        onClick={() => setEdit(item)}
                      >
                        <TagLabel item={item} />
                      </button>
                    ) : (
                      <TagLabel item={item} />
                    )
                  ) : canWrite ? (
                    <button
                      className="resource-name"
                      onClick={() => setEdit(item)}
                    >
                      {item.definition.name}
                    </button>
                  ) : (
                    <strong>{item.definition.name}</strong>
                  )}
                  <span className="product-note">
                    {item.definition.kind === "trigger"
                      ? `${item.definition.status[0]!.toUpperCase() + item.definition.status.slice(1)} · ${item.definition.event.replaceAll("_", " ")} → ${query.data.items.find((v) => v.id === (item.definition.kind === "trigger" ? item.definition.workflowId : ""))?.definition.name ?? "Workflow"}`
                      : item.definition.kind === "tag_group"
                        ? `${item.definition.exclusive ? "Exclusive" : "Multiple values"} group`
                        : item.definition.description}
                  </span>
                </div>
                {item.definition.kind === "trigger" &&
                  (() => {
                    const run = overview.data?.runs.find(
                      (r) =>
                        r.origin.kind === "trigger" &&
                        r.origin.triggerId === item.id,
                    );
                    return run ? (
                      <Link
                        className="tab-pill"
                        to="/runs/$runId"
                        params={{ runId: run.id }}
                      >
                        Last run
                      </Link>
                    ) : null;
                  })()}
                {item.definition.kind === "trigger" && (
                  <Button variant="ghost" onClick={() => setSimulation(item)}>
                    Dry-run
                  </Button>
                )}
                {item.definition.kind === "workflow" && (
                  <WorkflowRunSummary
                    workflowId={item.id}
                    runs={overview.data?.runs ?? []}
                  />
                )}
                <time
                  className="resource-date"
                  dateTime={new Date(item.updatedAt).toISOString()}
                  title={new Date(item.updatedAt).toLocaleString()}
                >
                  {new Date(item.updatedAt).toLocaleDateString(undefined, {
                    month: "short",
                    day: "numeric",
                  })}
                </time>
                {canWrite ? (
                  <Menu.Root>
                    <Menu.Trigger
                      className="icon-button resource-menu"
                      aria-label={`Options for ${item.definition.name}`}
                    >
                      <EllipsisIcon size={16} />
                    </Menu.Trigger>
                    <Menu.Portal>
                      <Menu.Positioner sideOffset={4} align="end">
                        <Menu.Popup>
                          <Menu.Item onClick={() => setEdit(item)}>
                            <PencilIcon size={14} />
                            Edit
                          </Menu.Item>
                          <Menu.Separator />
                          <Menu.Item
                            className="menu-destructive"
                            disabled={command.pending}
                            onClick={() =>
                              void command.run(
                                `delete:${item.id}:${item.revision}`,
                                async (idempotencyKey) => {
                                  const result = await client.automation.remove(
                                    {
                                      organisationId: workspace.organisation.id,
                                      id: item.id,
                                      expectedRevision: item.revision,
                                      idempotencyKey,
                                    },
                                  );
                                  setMessage(
                                    result.kind === "blocked"
                                      ? `Used by ${result.dependencies.map((v) => v.name).join(", ")}. Detach these references first.`
                                      : "",
                                  );
                                  return result;
                                },
                              )
                            }
                          >
                            <TrashIcon size={14} />
                            Delete
                          </Menu.Item>
                        </Menu.Popup>
                      </Menu.Positioner>
                    </Menu.Portal>
                  </Menu.Root>
                ) : (
                  <span className="resource-menu-space" />
                )}
              </div>
            ))}
          </div>
          {simulation && (
            <aside className="workflow-side-panel">
              <div className="panel-heading">
                <h2>{simulation.definition.name}</h2>
                <IconButton
                  label="Close dry-run"
                  onClick={() => setSimulation(null)}
                >
                  <CloseIcon />
                </IconButton>
              </div>
              <SimulationPanel
                key={simulation.id}
                item={simulation}
                items={query.data.items}
              />
            </aside>
          )}
        </div>
      )}
      {edit && (
        <ConfigurationEditor
          key={"id" in edit ? edit.id : edit.kind}
          value={edit}
          onClose={() => setEdit(null)}
        />
      )}
    </section>
  );
}
export function ConfigurationEditor({
  value,
  onClose,
}: {
  value: Configuration | ConfigurationDefinition;
  onClose: () => void;
}) {
  const existing = "definition" in value ? value : null;
  const [definition, setDefinition] = useState(
      existing?.definition ?? (value as ConfigurationDefinition),
    ),
    [pattern, setPattern] = useState("blank"),
    [error, setError] = useState(""),
    [id] = useState(existing?.id ?? crypto.randomUUID());
  const query = useConfiguration(),
    members = useMembers(),
    overview = useOverview(),
    command = useCommand(),
    { workspace, identity } = useProductWorkspace();
  const kindLabel = definition.kind.replaceAll("_", " ");
  return (
    <Dialog
      variant="compose"
      context={workspace.organisation.name}
      title={`${existing ? "Edit" : "New"} ${kindLabel}`}
      className={
        definition.kind === "trigger" || definition.kind === "policy"
          ? "dialog-wide"
          : undefined
      }
      onClose={onClose}
    >
      <DialogForm
        onSubmit={(e) => {
          e.preventDefault();
          const parsed = ConfigurationDefinitionSchema.safeParse(definition);
          if (!parsed.success) {
            setError(
              parsed.error.issues
                .map((i) => `${i.path.join(" ")}: ${i.message}`)
                .join("; "),
            );
            return;
          }
          setError("");
          void command
            .run(`save:${id}:${JSON.stringify(definition)}`, (idempotencyKey) =>
              client.automation.save({
                organisationId: workspace.organisation.id,
                id,
                expectedRevision: existing?.revision ?? 0,
                definition: parsed.data,
                idempotencyKey,
              }),
            )
            .then((result) => {
              if (result) onClose();
            });
        }}
      >
        {definition.kind === "workflow" && !existing && (
          <div className="dialog-sections">
            <Field label="Start with">
              <Select
                aria-label="Workflow starting pattern"
                value={pattern}
                options={[
                  { value: "blank", label: "Blank workflow" },
                  {
                    value: "parallel",
                    label: "Parallel agent work",
                    disabled: !query.data?.items.some(
                      (i) => i.definition.kind === "agent",
                    ),
                  },
                ]}
                onValueChange={(choice) => {
                  const agent = query.data?.items.find(
                    (i) => i.definition.kind === "agent",
                  );
                  if (choice === "parallel" && !agent) return;
                  setPattern(choice);
                  const blank = newDefinition("workflow", identity.id);
                  if (blank.kind !== "workflow") return;
                  setDefinition({
                    ...definition,
                    graph:
                      choice === "parallel"
                        ? parallelAgentGraph(agent!.id)
                        : blank.graph,
                  });
                }}
              />
            </Field>
          </div>
        )}
        <DefinitionFields
          value={definition}
          onChange={setDefinition}
          items={query.data?.items ?? []}
          members={members.data ?? []}
          repositories={overview.data?.repositories ?? []}
        />
        {(error || command.error) && (
          <div className="dialog-sections">
            <CommandError error={error || command.error} />
          </div>
        )}
        <DialogFooter
          start={
            definition.kind === "workflow" && !existing ? (
              <span className="dialog-hint">Edit steps after creating.</span>
            ) : undefined
          }
        >
          <Button variant="secondary" type="button" onClick={onClose}>
            Cancel
          </Button>
          <Button type="submit" disabled={command.pending}>
            {command.pending
              ? "Saving…"
              : existing
                ? "Save"
                : `Create ${kindLabel}`}
          </Button>
        </DialogFooter>
      </DialogForm>
    </Dialog>
  );
}
