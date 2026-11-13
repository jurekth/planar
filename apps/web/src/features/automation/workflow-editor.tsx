import { Popover } from "@newfront/ui/components/primitives";
import { ToggleGroup, Toggle } from "@newfront/ui/components/primitives";
import { Form } from "@newfront/ui/components/primitives";
import { Disclosure } from "@newfront/ui/components/primitives";
import { graphLayout } from "./graph-layout";
import { useBlocker } from "@tanstack/react-router";
import { Dialog } from "@newfront/ui/components/dialog";
import { useState, useRef } from "react";
import { useQuery } from "@tanstack/react-query";
import { List, GitBranch, LockKeyhole, Trash2 } from "lucide-react";
import {
  WorkflowDefinitionSchema,
  validateWorkflow,
  validateWorkflowPolicies,
  nodeOutcomes,
  type Configuration,
  type WorkflowGraph,
  type WorkflowNode,
  type WorkflowVersion,
  type DefinitionProblem,
} from "@newfront/domain";
import { Button } from "@newfront/ui/components/button";
import { Input } from "@newfront/ui/components/input";
import { Select } from "@newfront/ui/components/select";
import { Textarea } from "@newfront/ui/components/textarea";
import { ViewHeader } from "@/components/view-layout";
import { PageLoading, QueryFailure, PageState } from "@/components/page-state";
import { useProductWorkspace } from "@/features/workspace";
import {
  useConfiguration,
  useMembers,
  useOverview,
  useCommand,
} from "@/features/work/data";
import { CommandError } from "@/features/work/shared";
import { client } from "@/utils/orpc";
import { NodeFields, newNode, Outputs } from "./node-fields";
import { Field, LimitFields } from "./fields";
import { SimulationPanel } from "./simulation-panel";
export function WorkflowPage({ id }: { id: string }) {
  const query = useConfiguration();
  if (query.isPending) return <PageLoading label="Loading workflow" />;
  if (query.isError)
    return (
      <QueryFailure error={query.error} onRetry={() => void query.refetch()} />
    );
  const item = query.data.items.find((v) => v.id === id);
  return item?.definition.kind === "workflow" ? (
    <WorkflowEditor key={item.id} item={item} items={query.data.items} />
  ) : (
    <PageState kind="missing" title="Workflow not found" />
  );
}
function WorkflowEditor({
  item,
  items,
}: {
  item: Configuration;
  items: Configuration[];
}) {
  const initial = WorkflowDefinitionSchema.parse(item.definition);
  const [definition, writeDefinition] = useState(initial),
    [revision, setRevision] = useState(item.revision),
    [saved, setSaved] = useState(JSON.stringify(initial)),
    [selected, setSelected] = useState(initial.graph.entryId),
    [view, setView] = useState("outline"),
    [panel, setPanel] = useState(""),
    [changelog, setChangelog] = useState(""),
    [message, setMessage] = useState(""),
    [validation, setValidation] = useState<DefinitionProblem[]>([]),
    [compare, setCompare] = useState<WorkflowVersion | null>(null);
  const { workspace, identity } = useProductWorkspace(),
    members = useMembers(),
    overview = useOverview(),
    command = useCommand();
  const organisationId = workspace.organisation.id,
    canWrite = workspace.role !== "viewer",
    dirty = JSON.stringify(definition) !== saved;
  const blocker = useBlocker({
    shouldBlockFn: () => dirty,
    enableBeforeUnload: () => dirty,
    withResolver: true,
  });
  const history = useQuery({
    queryKey: [
      "account",
      identity.id,
      organisationId,
      "product",
      "workflow-history",
      item.id,
    ],
    queryFn: () => client.automation.history({ organisationId, id: item.id }),
  });
  const graph = definition.graph,
    node = graph.nodes.find((v) => v.id === selected),
    localProblems = [
      ...validateWorkflow(graph),
      ...validateWorkflowPolicies(
        graph,
        items.filter((v) => v.definition.kind === "policy"),
      ),
    ];
  const problems = [
    ...new Map(
      [...localProblems, ...validation].map((problem) => [
        `${problem.nodeId}:${problem.message}`,
        problem,
      ]),
    ).values(),
  ];
  function setDefinition(next: typeof definition) {
    writeDefinition(next);
    setValidation([]);
  }
  function setGraph(graph: WorkflowGraph) {
    setDefinition({ ...definition, graph });
    setValidation([]);
  }
  function setNode(node: WorkflowNode) {
    setGraph({
      ...graph,
      nodes: graph.nodes.map((v) => (v.id === node.id ? node : v)),
      edges: graph.edges.filter(
        (edge) =>
          edge.from !== node.id || nodeOutcomes(node).includes(edge.outcome),
      ),
    });
  }
  async function save() {
    const parsed = WorkflowDefinitionSchema.safeParse(definition);
    if (!parsed.success) {
      setValidation(
        parsed.error.issues.map((v) => ({
          nodeId: null,
          message: `${v.path.join(" ")}: ${v.message}`,
        })),
      );
      return;
    }
    return command.run(
      `draft:${revision}:${JSON.stringify(definition)}`,
      async (idempotencyKey) => {
        const result = await client.automation.save({
          organisationId,
          id: item.id,
          expectedRevision: revision,
          definition: parsed.data,
          idempotencyKey,
        });
        setRevision(result.item.revision);
        setSaved(JSON.stringify(parsed.data));
        setValidation(result.problems);
        setMessage("");
        return result;
      },
    );
  }
  const setEdge = (outcome: string, to: string) => {
    const remaining = graph.edges.filter(
      (e) => !(e.from === selected && e.outcome === outcome),
    );
    setGraph({
      ...graph,
      edges: to
        ? [
            ...remaining,
            {
              id: crypto.randomUUID(),
              from: selected,
              to,
              outcome: outcome as WorkflowGraph["edges"][number]["outcome"],
            },
          ]
        : remaining,
    });
  };
  return (
    <section className="workflow-page">
      {blocker.status === "blocked" && (
        <Dialog title="Unsaved workflow changes" onClose={blocker.reset}>
          <p>Save your draft before leaving.</p>
          <div className="inline-controls">
            <Button variant="outline" onClick={blocker.reset}>
              Keep editing
            </Button>
            <Button variant="ghost" onClick={blocker.proceed}>
              Discard changes
            </Button>
            <Button
              disabled={command.pending}
              onClick={() =>
                void save().then((result) => {
                  if (result) blocker.proceed();
                })
              }
            >
              Save and leave
            </Button>
          </div>
        </Dialog>
      )}
      <ViewHeader
        title={definition.name}
        actions={
          <>
            <Popover.Root>
              <Popover.Trigger className="tab-pill">
                {problems.length
                  ? `${problems.length} problems`
                  : "Valid definition"}
              </Popover.Trigger>
              <Popover.Portal>
                <Popover.Positioner sideOffset={6} align="end">
                  <Popover.Popup
                    aria-label="Workflow validation"
                    className="validation-popup"
                  >
                    <div className="context-menu">
                      {problems.length ? (
                        problems.map((p, i) => (
                          <Button
                            variant="plain"
                            className="menu-item"
                            key={i}
                            onClick={() => {
                              if (p.nodeId) setSelected(p.nodeId);
                            }}
                          >
                            {p.message}
                          </Button>
                        ))
                      ) : (
                        <p className="menu-message">Ready to publish</p>
                      )}
                    </div>
                  </Popover.Popup>
                </Popover.Positioner>
              </Popover.Portal>
            </Popover.Root>
            <Button
              variant="ghost"
              onClick={() => setPanel(panel === "history" ? "" : "history")}
            >
              History
            </Button>
            <Button
              variant="ghost"
              onClick={() => setPanel(panel === "simulate" ? "" : "simulate")}
            >
              Simulate
            </Button>
            {canWrite && (
              <>
                <Button
                  variant="outline"
                  disabled={command.pending || !dirty}
                  onClick={() => void save()}
                >
                  Save draft{dirty ? " *" : ""}
                </Button>
                <Button
                  disabled={dirty || command.pending}
                  onClick={() => setPanel("publish")}
                >
                  Publish
                </Button>
              </>
            )}
          </>
        }
      />
      <div className="workflow-toolbar">
        <ToggleGroup
          className="product-tabs"
          aria-label="Workflow view"
          value={[view]}
          onValueChange={(values) => {
            if (values[0]) setView(values[0]);
          }}
        >
          {[
            { id: "outline", label: "Outline", icon: List },
            { id: "graph", label: "Graph", icon: GitBranch },
          ].map((v) => (
            <Toggle
              key={v.id}

              value={v.id}
              className="tab-pill"
            >
              <v.icon size={14} />
              {v.label}
            </Toggle>
          ))}
        </ToggleGroup>
        <span className="product-note">
          {dirty ? "Unsaved changes" : "Draft saved"}
        </span>
      </div>
      <CommandError error={command.error} />
      {message && (
        <p className="workflow-notice" role="status">
          {message}
        </p>
      )}
      <div className={`workflow-layout ${panel ? "has-panel" : ""}`}>
        <div className="workflow-canvas">
          <div className="workflow-outline-heading">
            <h2>
              Steps <span>{graph.nodes.length}</span>
            </h2>
            {canWrite && (
              <Select
                aria-label="Add step"
                value=""
                options={[
                  { value: "", label: "Add step" },
                  ...[
                    "agent",
                    "checkpoint",
                    "condition",
                    "action",
                    "wait",
                    "end",
                  ].map((v) => ({
                    value: v,
                    label: v[0]!.toUpperCase() + v.slice(1),
                  })),
                ]}
                onValueChange={(v) => {
                  if (!v) return;
                  const node = newNode(v as WorkflowNode["kind"], items);
                  setGraph({ ...graph, nodes: [...graph.nodes, node] });
                  setSelected(node.id);
                }}
              />
            )}
          </div>
          {view === "outline" ? (
            <ol className="workflow-outline">
              {graph.nodes.map((n, index) => (
                <li key={n.id}>
                  <Button
                    variant="plain"
                    className={`workflow-step ${selected === n.id ? "selected" : ""}`}
                    onClick={() => setSelected(n.id)}
                  >
                    <span className="step-number">{index + 1}</span>
                    <span>
                      <strong>{n.name}</strong>
                      <small>
                        {n.kind === "checkpoint"
                          ? n.checkpointKind.replaceAll("_", " ")
                          : n.kind}
                        {n.id === graph.entryId ? " · Entry" : ""}
                      </small>
                    </span>
                    {n.kind === "checkpoint" && n.policyIds.length > 0 && (
                      <LockKeyhole size={13} />
                    )}
                    <span className="step-routing">
                      {graph.edges.filter((e) => e.from === n.id).length}{" "}
                      outcomes
                    </span>
                  </Button>
                </li>
              ))}
            </ol>
          ) : (
            <WorkflowGraphView
              graph={graph}
              selected={selected}
              onSelect={setSelected}
            />
          )}
          <Disclosure
            className="workflow-settings"
            title={<>Workflow settings</>}
          >
            <fieldset
              disabled={!canWrite || command.pending}
              className="product-form"
            >
              <Field label="Workflow name">
                <Input
                  aria-label="Workflow name"
                  value={definition.name}
                  onChange={(e) =>
                    setDefinition({ ...definition, name: e.target.value })
                  }
                />
              </Field>
              <Field label="Description">
                <Textarea
                  aria-label="Workflow description"
                  value={definition.description}
                  onChange={(e) =>
                    setDefinition({
                      ...definition,
                      description: e.target.value,
                    })
                  }
                />
              </Field>
              <Field label="Entry">
                <Select
                  aria-label="Entry step"
                  value={graph.entryId}
                  options={graph.nodes.map((v) => ({
                    value: v.id,
                    label: v.name,
                  }))}
                  onValueChange={(entryId) => setGraph({ ...graph, entryId })}
                />
              </Field>
              <LimitFields
                value={definition.limits}
                onChange={(limits) => setDefinition({ ...definition, limits })}
              />
              <Outputs
                label="Parameters"
                value={definition.parameters}
                onChange={(parameters) =>
                  setDefinition({ ...definition, parameters })
                }
              />
            </fieldset>
          </Disclosure>
        </div>
        <aside className="workflow-inspector">
          {node && (
            <fieldset
              className="product-form"
              disabled={!canWrite || command.pending}
            >
              <h2>Properties</h2>
              <NodeFields
                value={node}
                onChange={setNode}
                items={items}
                graph={graph}
                members={members.data ?? []}
                repositories={overview.data?.repositories ?? []}
              />
              {node.kind !== "end" && (
                <fieldset className="product-form">
                  <legend>Outcomes</legend>
                  {nodeOutcomes(node).map((outcome) => (
                    <Field key={outcome} label={outcome.replaceAll("_", " ")}>
                      <Select
                        aria-label={`Route ${outcome}`}
                        value={
                          graph.edges.find(
                            (e) => e.from === selected && e.outcome === outcome,
                          )?.to ?? ""
                        }
                        options={[
                          { value: "", label: "Choose step" },
                          ...graph.nodes.map((v) => ({
                            value: v.id,
                            label: v.name,
                          })),
                        ]}
                        onValueChange={(v) => setEdge(outcome, v)}
                      />
                    </Field>
                  ))}
                </fieldset>
              )}
              {!(node.kind === "checkpoint" && node.policyIds.length) && (
                <Button
                  variant="ghost"
                  disabled={
                    graph.nodes.length === 1 || graph.entryId === node.id
                  }
                  onClick={() => {
                    const nodes = graph.nodes.filter((n) => n.id !== selected);
                    setGraph({
                      ...graph,
                      nodes,
                      edges: graph.edges.filter(
                        (e) => e.from !== selected && e.to !== selected,
                      ),
                    });
                    setSelected(nodes[0]!.id);
                  }}
                >
                  <Trash2 size={13} />
                  Remove step
                </Button>
              )}
            </fieldset>
          )}
        </aside>
        {panel && (
          <aside className="workflow-side-panel">
            <div className="panel-heading">
              <h2>
                {panel === "publish"
                  ? "Publish version"
                  : panel === "history"
                    ? "Version history"
                    : "Simulation and dry-run"}
              </h2>
              <Button
                variant="plain"
                className="icon-button"
                aria-label="Close panel"
                onClick={() => setPanel("")}
              >
                ×
              </Button>
            </div>
            {panel === "publish" ? (
              <Form
                className="product-form"
                onSubmit={(e) => {
                  e.preventDefault();
                  void command.run(
                    `publish:${revision}:${changelog}`,
                    async (idempotencyKey) => {
                      const result = await client.automation.publish({
                        organisationId,
                        id: item.id,
                        expectedRevision: revision,
                        changelog,
                        idempotencyKey,
                      });
                      if (result.kind === "invalid")
                        setValidation(result.problems);
                      else {
                        setMessage(
                          `Version ${result.version.number} published`,
                        );
                        setPanel("");
                        setChangelog("");
                        await history.refetch();
                      }
                      return result;
                    },
                  );
                }}
              >
                <Field label="Changelog">
                  <Textarea
                    aria-label="Changelog"
                    required
                    maxLength={20000}
                    value={changelog}
                    onChange={(e) => setChangelog(e.target.value)}
                    rows={5}
                  />
                </Field>
                <Button type="submit" disabled={command.pending || dirty}>
                  Publish version
                </Button>
              </Form>
            ) : panel === "history" ? (
              <>
                {history.isError && (
                  <QueryFailure
                    error={history.error}
                    onRetry={() => void history.refetch()}
                  />
                )}
                <div className="version-list">
                  {history.data?.map((version) => (
                    <article key={version.id}>
                      <strong>Version {version.number}</strong>
                      <small>
                        {new Date(version.createdAt).toLocaleString()}
                      </small>
                      <p>{version.changelog}</p>
                      <div className="inline-controls">
                        <Button
                          variant="ghost"
                          onClick={() => setCompare(version)}
                        >
                          Compare draft
                        </Button>
                        {canWrite && (
                          <Button
                            variant="ghost"
                            disabled={dirty || command.pending}
                            onClick={() =>
                              void command.run(
                                `restore:${revision}:${version.id}`,
                                async (idempotencyKey) => {
                                  const result =
                                    await client.automation.restore({
                                      organisationId,
                                      id: item.id,
                                      versionId: version.id,
                                      expectedRevision: revision,
                                      idempotencyKey,
                                    });
                                  const restored =
                                    WorkflowDefinitionSchema.parse(
                                      result.definition,
                                    );
                                  setDefinition(restored);
                                  setRevision(result.revision);
                                  setSaved(JSON.stringify(restored));
                                  setSelected(restored.graph.entryId);
                                  setMessage(
                                    `Version ${version.number} restored into a new draft`,
                                  );
                                  return result;
                                },
                              )
                            }
                          >
                            Restore draft
                          </Button>
                        )}
                      </div>
                    </article>
                  ))}
                </div>
                {history.data?.length === 0 && (
                  <p className="product-note">No published versions</p>
                )}
                {compare && <VersionDiff version={compare} graph={graph} />}
              </>
            ) : (
              <SimulationPanel
                item={{ ...item, revision, definition }}
                items={items}
                disabled={dirty || command.pending}
              />
            )}
          </aside>
        )}
      </div>
    </section>
  );
}
function VersionDiff({
  version,
  graph,
}: {
  version: WorkflowVersion;
  graph: WorkflowGraph;
}) {
  const previous = version.definition.graph;
  return (
    <section className="version-diff">
      <h3>Version {version.number} → draft</h3>
      {graph.nodes.map((node) => {
        const prior = previous.nodes.find((v) => v.id === node.id);
        return !prior || JSON.stringify(prior) !== JSON.stringify(node) ? (
          <p key={node.id}>
            {prior ? "Changed" : "Added"}: {node.name}
          </p>
        ) : null;
      })}
      {previous.nodes
        .filter((node) => !graph.nodes.some((v) => v.id === node.id))
        .map((node) => (
          <p key={node.id}>Removed: {node.name}</p>
        ))}
      <p>
        Routes: {previous.edges.length} → {graph.edges.length}
      </p>
      <Disclosure title={<>Compare definitions</>}>
        <pre>{JSON.stringify(version.definition, null, 2)}</pre>
        <pre>{JSON.stringify(graph, null, 2)}</pre>
      </Disclosure>
    </section>
  );
}
export function WorkflowGraphView({
  graph,
  selected,
  onSelect,
}: {
  graph: WorkflowGraph;
  selected: string;
  onSelect: (id: string) => void;
}) {
  const { positions, width, height } = graphLayout(graph);
  const [zoom, setZoom] = useState(1),
    viewport = useRef<HTMLDivElement>(null);
  return (
    <div>
      <div className="graph-controls">
        <Button
          variant="plain"
          className="icon-button"
          aria-label="Zoom out"
          onClick={() => setZoom((v) => Math.max(0.01, v / 1.2))}
        >
          −
        </Button>
        <span>{Math.round(zoom * 100)}%</span>
        <Button
          variant="plain"
          className="icon-button"
          aria-label="Zoom in"
          onClick={() => setZoom((v) => Math.min(1.5, v * 1.2))}
        >
          +
        </Button>
        <Button
          variant="plain"
          className="tab-pill"
          onClick={() =>
            setZoom(
              Math.min(
                1,
                ((viewport.current?.clientWidth ?? width) - 20) / width,
              ),
            )
          }
        >
          Fit
        </Button>
      </div>
      <div ref={viewport} className="workflow-graph-scroll">
        <div style={{ width: width * zoom, height: height * zoom }}>
          <div
            className="workflow-graph-surface"
            style={{
              width,
              height,
              transform: `scale(${zoom})`,
              transformOrigin: "top left",
            }}
          >
            <svg width={width} height={height} aria-hidden="true">
              <defs>
                <marker
                  id="workflow-arrow"
                  viewBox="0 0 10 10"
                  refX="9"
                  refY="5"
                  markerWidth="5"
                  markerHeight="5"
                  orient="auto-start-reverse"
                >
                  <path d="M 0 0 L 10 5 L 0 10 z" fill="currentColor" />
                </marker>
              </defs>
              {graph.edges.map((e, index) => {
                const from = positions.get(e.from),
                  to = positions.get(e.to);
                if (!from || !to) return null;
                const x = from.x + 220,
                  y = from.y + 33,
                  tx = to.x,
                  ty = to.y + 33,
                  forward = tx > x;
                const lane = 24 + (index % 5) * 12;
                const d = forward
                  ? `M ${x} ${y} C ${x + 50} ${y},${tx - 50} ${ty},${tx} ${ty}`
                  : `M ${x} ${y} C ${x + lane} ${y},${x + lane} ${from.y - lane},${x} ${from.y - lane} L ${tx - lane} ${from.y - lane} C ${tx - lane} ${from.y - lane},${tx - lane} ${ty},${tx} ${ty}`;
                return (
                  <g
                    key={e.id}
                    className={
                      e.from === selected
                        ? "graph-connection selected"
                        : "graph-connection"
                    }
                  >
                    <path d={d} fill="none" markerEnd="url(#workflow-arrow)" />
                    <text
                      className={
                        e.from === selected
                          ? "graph-edge-label"
                          : "graph-edge-label-muted"
                      }
                      x={forward ? (x + tx) / 2 : x + 5}
                      y={forward ? (y + ty) / 2 - 7 : from.y - lane - 5}
                    >
                      {e.outcome.replaceAll("_", " ")}
                    </text>
                  </g>
                );
              })}
            </svg>
            {graph.nodes.map((n) => {
              const position = positions.get(n.id)!;
              return (
                <Button
                  variant="plain"
                  key={n.id}
                  style={{ left: position.x, top: position.y, width: 220 }}
                  className={`workflow-step graph-positioned-node ${selected === n.id ? "selected" : ""}`}
                  onClick={() => onSelect(n.id)}
                >
                  <GitBranch size={14} />
                  <span>
                    <strong>{n.name}</strong>
                    <small>
                      {n.kind}
                      {n.id === graph.entryId ? " · Entry" : ""}
                    </small>
                  </span>
                </Button>
              );
            })}
          </div>
        </div>
      </div>
    </div>
  );
}
