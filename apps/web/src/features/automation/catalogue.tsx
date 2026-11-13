import { Form } from "@newfront/ui/components/primitives";
import { SimulationPanel } from "./simulation-panel";
import { useState } from "react";
import { Link } from "@tanstack/react-router";
import { Plus, ChevronRight } from "lucide-react";
import {
  ConfigurationDefinitionSchema,
  defaultLimits,
  emptyIssueFilter,
  type Configuration,
  type ConfigurationDefinition,
} from "@newfront/domain";
import { Button } from "@newfront/ui/components/button";
import { Dialog } from "@newfront/ui/components/dialog";
import { ViewHeader, ListToolbar } from "@/components/view-layout";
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
export function newDefinition(
  kind: ConfigurationDefinition["kind"],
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
      return { ...basic, kind, instructions: "", repositoryIds: [] };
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
        ownerId: null,
        notifyUserIds: [],
      };
    case "workflow": {
      const id = crypto.randomUUID();
      return {
        ...basic,
        kind,
        graph: {
          entryId: id,
          nodes: [
            {
              id,
              kind: "end",
              name: "Done",
              outcome: "succeeded",
              maxIterations: null,
            },
          ],
          edges: [],
        },
        limits: defaultLimits,
        parameters: [],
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
export function Catalogue({ kind }: { kind: ConfigurationDefinition["kind"] }) {
  const query = useConfiguration(),
    command = useCommand(),
    overview = useOverview(),
    { workspace } = useProductWorkspace();
  const [search, setSearch] = useState(""),
    [edit, setEdit] = useState<Configuration | ConfigurationDefinition | null>(
      null,
    ),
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
      (v.definition.kind === kind ||
        (kind === "tag" && v.definition.kind === "tag_group")) &&
      v.definition.name.toLowerCase().includes(search.toLowerCase()),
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
  return (
    <section>
      <ViewHeader
        title={labels[kind]}
        actions={
          canWrite && (
            <>
              {kind === "tag" && (
                <Button
                  variant="ghost"
                  onClick={() => setEdit(newDefinition("tag_group"))}
                >
                  New group
                </Button>
              )}
              <Button onClick={() => setEdit(newDefinition(kind))}>
                <Plus size={14} />
                New {kind.replaceAll("_", " ")}
              </Button>
            </>
          )
        }
      />
      <ListToolbar
        search={search}
        onSearch={setSearch}
        searchLabel={`Filter ${labels[kind].toLowerCase()}`}
      />
      <div className={simulation ? "catalogue-with-panel" : ""}>
        <div className="configuration-list">
          <CommandError error={command.error} />
          {message && (
            <p role="status" className="form-error">
              {message}
            </p>
          )}
          {items.map((item) => (
            <div
              className={`automation-row ${item.definition.kind === "tag_group" ? "configuration-group" : ""}`}
              key={item.id}
            >
              <div className="automation-row-info">
                {item.definition.kind === "workflow" ? (
                  <Link
                    to="/workflows/$workflowId"
                    params={{ workflowId: item.id }}
                  >
                    {item.definition.name}
                    <ChevronRight size={14} />
                  </Link>
                ) : item.definition.kind === "project" ? (
                  <Link
                    to="/projects/$projectId"
                    params={{ projectId: item.id }}
                  >
                    {item.definition.name}
                    <ChevronRight size={14} />
                  </Link>
                ) : item.definition.kind === "tag" ? (
                  <TagLabel item={item} />
                ) : (
                  <strong>{item.definition.name}</strong>
                )}
                <span className="product-note">
                  {item.definition.kind === "trigger"
                    ? `${item.definition.event.replaceAll("_", " ")} → ${query.data.items.find((v) => v.id === (item.definition.kind === "trigger" ? item.definition.workflowId : ""))?.definition.name ?? "Workflow"} · ${item.definition.status}`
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
              {item.definition.kind === "agent" && canWrite && (
                <Button
                  variant="ghost"
                  disabled={command.pending}
                  onClick={() =>
                    void command.run(`agent:${item.id}`, async () => {
                      const result = await client.automation.invoke({
                        organisationId: workspace.organisation.id,
                        id: item.id,
                        issueId: null,
                        expectedVersionId: null,
                        parameters: {},
                      });
                      setMessage("Agent execution is unavailable.");
                      return result;
                    })
                  }
                >
                  Invoke
                </Button>
              )}
              {canWrite && (
                <>
                  <Button variant="ghost" onClick={() => setEdit(item)}>
                    Edit
                  </Button>
                  <Button
                    variant="ghost"
                    disabled={command.pending}
                    onClick={() =>
                      void command.run(
                        `delete:${item.id}:${item.revision}`,
                        async (idempotencyKey) => {
                          const result = await client.automation.remove({
                            organisationId: workspace.organisation.id,
                            id: item.id,
                            expectedRevision: item.revision,
                            idempotencyKey,
                          });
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
                    Delete
                  </Button>
                </>
              )}
            </div>
          ))}
          {!items.length && (
            <div className="product-empty">
              <h2>No {labels[kind].toLowerCase()}</h2>
              {canWrite && (
                <Button
                  variant="outline"
                  onClick={() => setEdit(newDefinition(kind))}
                >
                  Create {kind.replaceAll("_", " ")}
                </Button>
              )}
            </div>
          )}
        </div>
        {simulation && (
          <aside className="workflow-side-panel">
            <div className="panel-heading">
              <h2>{simulation.definition.name}</h2>
              <Button
                variant="plain"
                className="icon-button"
                aria-label="Close dry-run"
                onClick={() => setSimulation(null)}
              >
                ×
              </Button>
            </div>
            <SimulationPanel
              key={simulation.id}
              item={simulation}
              items={query.data.items}
            />
          </aside>
        )}
      </div>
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
    [error, setError] = useState(""),
    [id] = useState(existing?.id ?? crypto.randomUUID());
  const query = useConfiguration(),
    members = useMembers(),
    overview = useOverview(),
    command = useCommand(),
    { workspace } = useProductWorkspace();
  return (
    <Dialog
      title={`${existing ? "Edit" : "New"} ${definition.kind.replaceAll("_", " ")}`}
      onClose={onClose}
      className="product-dialog"
    >
      <Form
        className="product-form"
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
        <DefinitionFields
          value={definition}
          onChange={setDefinition}
          items={query.data?.items ?? []}
          members={members.data ?? []}
          repositories={overview.data?.repositories ?? []}
        />
        {definition.kind === "workflow" && (
          <p className="product-note">
            Open the workflow after saving to edit its steps.
          </p>
        )}
        <CommandError error={error || command.error} />
        <Button type="submit" disabled={command.pending}>
          {command.pending ? "Saving…" : "Save"}
        </Button>
      </Form>
    </Dialog>
  );
}
