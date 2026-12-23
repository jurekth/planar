import { Link, useBlocker } from "@tanstack/react-router";
import { useState } from "react";
import { useQuery } from "@tanstack/react-query";
import { Menu, Popover } from "@newfront/ui/components/primitives";
import { Button } from "@newfront/ui/components/button";
import { Dialog } from "@newfront/ui/components/dialog";
import { Input } from "@newfront/ui/components/input";
import { Select } from "@newfront/ui/components/select";
import { Textarea } from "@newfront/ui/components/textarea";
import {
  CheckIcon,
  HistoryIcon,
  PlayIcon,
  PlusIcon,
  TrashIcon,
  WarningIcon,
  CloseIcon,
  SidebarIcon,
  SettingsIcon,
} from "@newfront/ui/components/icons";
import {
  WorkflowDefinitionSchema,
  validateWorkflow,
  validateWorkflowPolicies,
  nodeOutcomes,
  isLoop,
  loopRegions,
  parallelRegions,
  nodeInputs,
  hasOpenInputs,
  bindNodeInput,
  unbindRemovedSources,
  inputBindingProblem,
  findOutput,
  sameWorkflowType,
  startNode,
  MAX_PARALLEL_BRANCHES,
  type Configuration,
  type OutputRef,
  type DefinitionProblem,
  type WorkflowGraph,
  type WorkflowNode,
  type WorkflowOutcome,
} from "@newfront/domain";
import { ViewHeader } from "@/components/view-layout";
import { toast } from "@/components/toast";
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
import { NodeFields, Outputs, newNode, type AddableKind } from "./node-fields";
import { Field, LimitFields } from "./fields";
import { SimulationPanel } from "./simulation-panel";
import { StepKindIcon, stepKinds } from "./step-kind";
import { WorkflowGraphView, type ConnectionEdit } from "./workflow-graph";
import { layoutGraph, type Point } from "./graph-layout";

const addableKinds: AddableKind[] = [
  "agent",
  "checkpoint",
  "condition",
  "action",
  "wait",
  "parallel",
  "for_each",
  "loop",
  "end",
];
// New steps in a hand-arranged graph go below everything already placed.
const PLACEMENT_ROW = 200,
  PLACEMENT_COLUMN = 300;
import { HistoryDialog, PublishDialog } from "./workflow-dialogs";

type DialogKind = "" | "publish" | "history" | "run";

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
    [selected, setSelected] = useState(""),
    [inspectorOpen, setInspectorOpen] = useState(true),
    [dialog, setDialog] = useState<DialogKind>(""),
    [validation, setValidation] = useState<DefinitionProblem[]>([]);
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
  const latest = history.data?.[0];
  function setDefinition(next: typeof definition) {
    writeDefinition(next);
    setValidation([]);
  }
  function setGraph(graph: WorkflowGraph) {
    setDefinition({ ...definition, graph });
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
        return result;
      },
    );
  }
  /** Adds steps; in a hand-arranged graph they are placed below the existing steps. */
  function addSteps(created: WorkflowNode[], at?: Point) {
    const placed = graph.nodes.flatMap((n) => (n.position ? [n.position] : []));
    const origin =
      at ??
      (placed.length
        ? {
            x: Math.min(...placed.map((p) => p.x)),
            y: Math.max(...placed.map((p) => p.y)) + PLACEMENT_ROW,
          }
        : null);
    const existing = at ? layoutGraph(graph).nodes : null;
    setGraph({
      ...graph,
      nodes: [
        ...graph.nodes.map((n) =>
          existing && n.position === null
            ? {
                ...n,
                position: {
                  x: existing.get(n.id)!.x,
                  y: existing.get(n.id)!.y,
                },
              }
            : n,
        ),
        ...created.map((n, i) => ({
          ...n,
          ...(n.kind === "end" && n.outcome === "succeeded"
            ? {
                inputs: graph.outputs.map((output) => ({
                  name: output.name,
                  from: null,
                })),
              }
            : {}),
          position: origin
            ? { x: origin.x + i * PLACEMENT_COLUMN, y: origin.y }
            : null,
        })),
      ],
    });
    setSelected(created[0]!.id);
  }
  function addCollectionWorker() {
    if (!node || !isLoop(node)) return;
    const end = graph.nodes.find(
      (n) => n.id === node.endId && n.kind === "loop_end",
    );
    if (!end || end.kind !== "loop_end") return;
    const worker = newNode("agent", items)[0]!;
    if (worker.kind !== "agent") return;
    worker.name = node.kind === "loop" ? "Refine the result" : "Work on item";
    worker.instructions =
      "Own the supplied work through investigation, implementation, verification, and correction. Return the result when the work is complete.";
    worker.inputs = [
      {
        name: node.kind === "loop" ? "previous" : "item",
        from: {
          nodeId: node.id,
          output: node.kind === "loop" ? "previous" : "item",
        },
      },
    ];
    worker.outputs = [
      { name: "result", type: "string" },
      ...(node.kind === "loop"
        ? [{ name: "done", type: "boolean" as const }]
        : []),
    ];
    if (node.position)
      worker.position = {
        x: node.position.x + PLACEMENT_COLUMN,
        y: node.position.y,
      };
    const names = new Set(end.inputs.map((input) => input.name));
    let name = "result";
    for (let i = 2; names.has(name); i++) name = `result${i}`;
    setGraph({
      ...graph,
      nodes: [
        ...graph.nodes.map((n) =>
          n.id === end.id
            ? {
                ...end,
                inputs: [
                  ...end.inputs,
                  { name, from: { nodeId: worker.id, output: "result" } },
                ],
                until:
                  node.kind === "loop"
                    ? { nodeId: worker.id, output: "done" }
                    : null,
              }
            : n,
        ),
        worker,
      ],
      edges: [
        ...graph.edges,
        {
          id: crypto.randomUUID(),
          from: node.id,
          to: worker.id,
          outcome: "item",
        },
        {
          id: crypto.randomUUID(),
          from: worker.id,
          to: end.id,
          outcome: "success",
        },
        {
          id: crypto.randomUUID(),
          from: worker.id,
          to: end.id,
          outcome: "failure",
        },
      ],
    });
  }
  function addParallelWorker() {
    if (node?.kind !== "parallel") return;
    const branches = graph.edges.filter(
      (e) => e.from === node.id && e.outcome === "branch",
    );
    if (branches.length >= MAX_PARALLEL_BRANCHES) return;
    const worker = newNode("agent", items)[0]!;
    if (worker.kind !== "agent") return;
    worker.name = `Branch ${branches.length + 1}`;
    worker.instructions =
      "Complete this branch’s assigned outcome. Investigate, implement, verify, and correct your work within the admitted resources.";
    worker.outputs = [{ name: "result", type: "string" }];
    if (node.position)
      worker.position = {
        x: node.position.x + PLACEMENT_COLUMN,
        y: node.position.y + branches.length * PLACEMENT_ROW,
      };
    setGraph({
      ...graph,
      nodes: [...graph.nodes, worker],
      edges: [
        ...graph.edges,
        {
          id: crypto.randomUUID(),
          from: node.id,
          to: worker.id,
          outcome: "branch",
        },
        {
          id: crypto.randomUUID(),
          from: worker.id,
          to: node.joinId,
          outcome: "success",
        },
        {
          id: crypto.randomUUID(),
          from: worker.id,
          to: node.joinId,
          outcome: "failure",
        },
      ],
    });
  }
  function moveSteps(positions: Map<string, Point>) {
    setGraph({
      ...graph,
      nodes: graph.nodes.map((n) => ({
        ...n,
        position: positions.get(n.id) ?? n.position,
      })),
    });
  }
  /**
   * Dropping an output on a data input binds it. Agents and checkpoints also
   * accept drops on their "add input" row, which appends a named input.
   */
  function bindInput(from: OutputRef, to: string, index: number | null) {
    const target = graph.nodes.find((n) => n.id === to);
    if (!target) return;
    const slot =
      index ?? (hasOpenInputs(target) ? nodeInputs(target).length : null);
    const problem =
      slot === null
        ? "Choose a data input"
        : inputBindingProblem(graph, target, index, from);
    if (problem || slot === null) {
      toast(problem ?? "Choose a data input");
      return;
    }
    setNode(bindNodeInput(target, slot, from));
    setSelected(to);
  }
  function addBranch(from: string, to: string) {
    if (
      graph.edges.some(
        (e) => e.from === from && e.outcome === "branch" && e.to === to,
      )
    )
      return;
    setGraph({
      ...graph,
      edges: [
        ...graph.edges,
        { id: crypto.randomUUID(), from, to, outcome: "branch" },
      ],
    });
  }
  /** A shared connector detaches/reconnects all its wires in one draft edit. */
  function reconnect(edits: ConnectionEdit[]) {
    const removed = new Set(
      edits.flatMap(({ connection }) =>
        connection.kind === "outcome" ? [connection.edge.id] : [],
      ),
    );
    const replacements = edits.flatMap(({ replacement }) =>
      replacement?.kind === "outcome" ? [replacement.edge] : [],
    );
    const dataEdits = edits.filter(
      ({ connection }) => connection.kind === "data",
    );
    setGraph({
      ...graph,
      edges: [
        ...graph.edges.filter(
          (e) =>
            !removed.has(e.id) &&
            !replacements.some(
              (next) =>
                e.from === next.from &&
                e.outcome === next.outcome &&
                (e.outcome !== "branch" || e.to === next.to),
            ),
        ),
        ...replacements,
      ],
      nodes: graph.nodes.map((n) => {
        let next = n;
        for (const { connection: c } of dataEdits)
          if (c.kind === "data" && c.to === n.id)
            next = bindNodeInput(next, c.index, null);
        for (const { replacement: r } of dataEdits) {
          if (r?.kind !== "data" || r.to !== n.id || !r.input.from) continue;
          const slot =
            r.index >= 0 && nodeInputs(next)[r.index]
              ? r.index
              : nodeInputs(next).length;
          next = bindNodeInput(next, slot, r.input.from);
        }
        return next;
      }),
    });
  }
  const setEdge = (from: string, outcome: WorkflowOutcome, to: string) => {
    const remaining = graph.edges.filter(
      (e) => !(e.from === from && e.outcome === outcome),
    );
    setGraph({
      ...graph,
      edges: to
        ? [...remaining, { id: crypto.randomUUID(), from, to, outcome }]
        : remaining,
    });
  };
  function canRemoveStep(id: string) {
    const n = graph.nodes.find((n) => n.id === id);
    return (
      !!n &&
      n.kind !== "start" &&
      n.kind !== "loop_end" &&
      n.kind !== "join" &&
      !(n.kind === "checkpoint" && n.policyIds.length)
    );
  }
  function removeStep(id: string) {
    const target = graph.nodes.find((n) => n.id === id);
    if (!target || !canRemoveStep(id)) return;
    const region = loopRegions(graph).find((r) => r.owner.id === id);
    const parallel = parallelRegions(graph).find((r) => r.parallel.id === id);
    const removed = new Set([
      id,
      ...(region ? [region.owner.endId, ...region.body] : []),
      ...(parallel
        ? [
            parallel.parallel.joinId,
            ...parallel.branches.flatMap((b) =>
              [...b.nodes].filter(
                (id) => graph.nodes.find((n) => n.id === id)?.kind !== "end",
              ),
            ),
          ]
        : []),
    ]);
    setGraph({
      ...graph,
      nodes: graph.nodes
        .filter((n) => !removed.has(n.id))
        .map((n) => unbindRemovedSources(n, removed)),
      edges: graph.edges.filter(
        (e) => !removed.has(e.from) && !removed.has(e.to),
      ),
    });
    setSelected("");
  }
  const problemNodes = new Set(problems.map((p) => p.nodeId));
  return (
    <section className="workflow-page">
      {blocker.status === "blocked" && (
        <Dialog
          title="Unsaved changes"
          size="sm"
          onClose={blocker.reset}
          footer={
            <>
              <Button variant="ghost" onClick={blocker.proceed}>
                Discard
              </Button>
              <Button variant="secondary" onClick={blocker.reset}>
                Keep editing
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
            </>
          }
        >
          <p className="wf-dialog-copy">Save your draft before leaving.</p>
        </Dialog>
      )}
      {dialog === "publish" && (
        <PublishDialog
          workflowName={definition.name}
          pending={command.pending}
          error={command.error}
          problems={validation}
          onClose={() => setDialog("")}
          onPublish={(changelog) =>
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
                if (result.kind === "invalid") setValidation(result.problems);
                else {
                  toast(`Version ${result.version.number} published`);
                  setDialog("");
                  await history.refetch();
                }
                return result;
              },
            )
          }
        />
      )}
      {dialog === "history" && (
        <HistoryDialog
          workflowName={definition.name}
          versions={history.data}
          error={history.isError ? history.error : null}
          onRetry={() => void history.refetch()}
          graph={graph}
          canRestore={canWrite && !dirty}
          pending={command.pending}
          onClose={() => setDialog("")}
          onRestore={(version) =>
            void command.run(
              `restore:${revision}:${version.id}`,
              async (idempotencyKey) => {
                const result = await client.automation.restore({
                  organisationId,
                  id: item.id,
                  versionId: version.id,
                  expectedRevision: revision,
                  idempotencyKey,
                });
                const restored = WorkflowDefinitionSchema.parse(
                  result.definition,
                );
                setDefinition(restored);
                setRevision(result.revision);
                setSaved(JSON.stringify(restored));
                setSelected("");
                setDialog("");
                toast(`Version ${version.number} restored into your draft`);
                return result;
              },
            )
          }
        />
      )}
      {dialog === "run" && (
        <Dialog
          variant="compose"
          title="Run workflow"
          context={definition.name}
          onClose={() => setDialog("")}
        >
          <SimulationPanel
            item={{ ...item, revision, definition }}
            items={items}
            disabled={dirty || command.pending}
          />
        </Dialog>
      )}
      <ViewHeader
        breadcrumb={<Link to="/workflows">Workflows</Link>}
        title={definition.name}
        subtitle={[
          latest ? `v${latest.number} published` : "Not published",
          dirty ? "Unsaved changes" : "Draft saved",
        ].join(" · ")}
        actions={
          <>
            <Popover.Root>
              <Popover.Trigger
                render={
                  <Button
                    variant="ghost"
                    size="sm"
                    className="wf-validation-trigger"
                    data-invalid={problems.length ? "" : undefined}
                  />
                }
              >
                {problems.length ? (
                  <WarningIcon size={14} />
                ) : (
                  <CheckIcon size={14} />
                )}
                {problems.length
                  ? `${problems.length} ${problems.length === 1 ? "problem" : "problems"}`
                  : "Valid"}
              </Popover.Trigger>
              <Popover.Portal>
                <Popover.Positioner sideOffset={6} align="end">
                  <Popover.Popup
                    aria-label="Workflow validation"
                    className="wf-validation-popup"
                  >
                    <ValidationList
                      problems={problems}
                      graph={graph}
                      onSelect={(id) => {
                        setSelected(id);
                        setInspectorOpen(true);
                      }}
                    />
                  </Popover.Popup>
                </Popover.Positioner>
              </Popover.Portal>
            </Popover.Root>
            <Button
              variant="ghost"
              size="sm"
              onClick={() => setDialog("history")}
            >
              <HistoryIcon size={14} />
              History
            </Button>
            <Button variant="ghost" size="sm" onClick={() => setDialog("run")}>
              <PlayIcon size={14} />
              Run
            </Button>
            {canWrite && (
              <>
                <Button
                  variant="secondary"
                  size="sm"
                  disabled={command.pending || !dirty}
                  onClick={() => void save()}
                >
                  Save draft
                </Button>
                <Button
                  size="sm"
                  disabled={dirty || command.pending}
                  title={dirty ? "Save your draft first" : undefined}
                  onClick={() => setDialog("publish")}
                >
                  Publish
                </Button>
              </>
            )}
          </>
        }
      />
      <CommandError error={command.error} />
      <div className="wf-stage">
        <WorkflowGraphView
          graph={graph}
          selected={selected}
          onSelect={setSelected}
          fullscreen
          inspectorVisible={inspectorOpen}
          onInspect={(id) => {
            setSelected(id);
            setInspectorOpen(true);
          }}
          onRemoveNode={canWrite && !command.pending ? removeStep : undefined}
          canRemoveNode={canRemoveStep}
          addStepActions={
            canWrite && !command.pending
              ? addableKinds.map((kind) => ({
                  label: stepKinds[kind].label,
                  icon: <StepKindIcon kind={kind} size={14} />,
                  run: (at: Point) => addSteps(newNode(kind, items), at),
                }))
              : undefined
          }
          controls={
            <>
              {canWrite && (
                <Menu.Root>
                  <Menu.Trigger
                    render={<Button variant="secondary" size="sm" />}
                  >
                    <PlusIcon size={14} />
                    Add step
                  </Menu.Trigger>
                  <Menu.Portal>
                    <Menu.Positioner sideOffset={4} align="end">
                      <Menu.Popup>
                        {addableKinds.map((kind) => {
                          const Icon = stepKinds[kind].icon;
                          return (
                            <Menu.Item
                              key={kind}
                              onClick={() => addSteps(newNode(kind, items))}
                            >
                              <Icon size={14} />
                              {stepKinds[kind].label}
                            </Menu.Item>
                          );
                        })}
                      </Menu.Popup>
                    </Menu.Positioner>
                  </Menu.Portal>
                </Menu.Root>
              )}
            </>
          }
          problems={problemNodes}
          {...(canWrite && !command.pending
            ? {
                onConnect: (
                  from: string,
                  outcome: WorkflowOutcome,
                  to: string,
                ) => {
                  if (outcome === "branch") addBranch(from, to);
                  else setEdge(from, outcome, to);
                  setSelected(from);
                },
                onBind: bindInput,
                onReconnect: reconnect,
                onMove: moveSteps,
                onTidy: () =>
                  setGraph({
                    ...graph,
                    nodes: graph.nodes.map((n) => ({
                      ...n,
                      position: null,
                    })),
                  }),
              }
            : {})}
        />
        {!inspectorOpen && (
          <Button
            className="wf-inspector-toggle"
            variant="secondary"
            size="sm"
            aria-label="Show inspector"
            onClick={() => setInspectorOpen(true)}
          >
            <SidebarIcon size={14} />
            Inspector
          </Button>
        )}
        {inspectorOpen && (
          <aside
            className="wf-inspector"
            aria-label={node ? "Step properties" : "Workflow settings"}
          >
            <div className="wf-inspector-header">
              {node ? (
                <StepKindIcon kind={node.kind} size={16} />
              ) : (
                <SettingsIcon size={16} />
              )}
              <h2>{node?.name ?? "Workflow settings"}</h2>
              <Button
                className="ml-auto"
                variant="ghost"
                size="icon-xs"
                aria-label="Hide inspector"
                onClick={() => setInspectorOpen(false)}
              >
                <CloseIcon size={14} />
              </Button>
            </div>
            <div className="wf-inspector-body">
              {!node && (
                <fieldset
                  disabled={!canWrite || command.pending}
                  className="wf-form"
                >
                  <Field label="Name">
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
                  {startNode(graph) && (
                    <Outputs
                      label="Required inputs"
                      value={startNode(graph)!.parameters}
                      onChange={(parameters) =>
                        setNode({ ...startNode(graph)!, parameters })
                      }
                    />
                  )}
                  <Outputs
                    label="Workflow outputs"
                    value={graph.outputs}
                    onChange={(outputs) =>
                      setGraph({
                        ...graph,
                        outputs,
                        nodes: graph.nodes.map((n) => {
                          if (n.kind !== "end" || n.outcome !== "succeeded")
                            return n;
                          return {
                            ...n,
                            inputs: outputs.map((output, index) => {
                              const previous =
                                n.inputs.find((i) => i.name === output.name) ??
                                n.inputs.find(
                                  (i) => i.name === graph.outputs[index]?.name,
                                );
                              const source = previous?.from
                                ? findOutput(graph, previous.from)
                                : null;
                              return {
                                name: output.name,
                                from:
                                  source &&
                                  sameWorkflowType(output.type, source.type)
                                    ? previous!.from
                                    : null,
                              };
                            }),
                          };
                        }),
                      })
                    }
                  />
                  <LimitFields
                    value={definition.limits}
                    onChange={(limits) =>
                      setDefinition({ ...definition, limits })
                    }
                  />
                </fieldset>
              )}

              {node && (
                <fieldset
                  className="wf-form"
                  disabled={!canWrite || command.pending}
                >
                  <NodeFields
                    value={node}
                    onChange={setNode}
                    onAddWorker={addCollectionWorker}
                    items={items}
                    graph={graph}
                    members={members.data ?? []}
                    repositories={overview.data?.repositories ?? []}
                  />
                  {(isLoop(node) || node.kind === "parallel") && (
                    <Button
                      variant="ghost"
                      onClick={() =>
                        setSelected(isLoop(node) ? node.endId : node.joinId)
                      }
                    >
                      Edit completion and results
                    </Button>
                  )}
                  {node.kind === "parallel" && (
                    <div
                      className="wf-form wf-outcomes"
                      role="group"
                      aria-label="Branches"
                    >
                      <h3>Branches</h3>
                      <Button
                        variant="secondary"
                        disabled={
                          graph.edges.filter(
                            (e) => e.from === node.id && e.outcome === "branch",
                          ).length >= MAX_PARALLEL_BRANCHES
                        }
                        onClick={addParallelWorker}
                      >
                        Add branch step
                      </Button>
                      {graph.edges
                        .filter(
                          (e) => e.from === node.id && e.outcome === "branch",
                        )
                        .map((edge, index) => (
                          <div
                            className="inline-controls wf-binding"
                            key={edge.id}
                          >
                            <Select
                              aria-label={`Branch ${index + 1}`}
                              value={edge.to}
                              options={graph.nodes
                                .filter(
                                  (v) => v.id !== node.id && v.kind !== "start",
                                )
                                .map((v) => ({ value: v.id, label: v.name }))}
                              onValueChange={(to) =>
                                setGraph({
                                  ...graph,
                                  edges: graph.edges.map((e) =>
                                    e.id === edge.id ? { ...e, to } : e,
                                  ),
                                })
                              }
                            />
                            <Button
                              variant="plain"
                              type="button"
                              className="icon-button"
                              aria-label={`Remove branch ${index + 1}`}
                              onClick={() =>
                                setGraph({
                                  ...graph,
                                  edges: graph.edges.filter(
                                    (e) => e.id !== edge.id,
                                  ),
                                })
                              }
                            >
                              ×
                            </Button>
                          </div>
                        ))}
                      <Select
                        aria-label="Add branch"
                        value=""
                        disabled={
                          graph.edges.filter(
                            (e) => e.from === node.id && e.outcome === "branch",
                          ).length >= MAX_PARALLEL_BRANCHES
                        }
                        options={[
                          { value: "", label: "Add branch…" },
                          ...graph.nodes
                            .filter(
                              (v) =>
                                v.id !== node.id &&
                                v.kind !== "start" &&
                                !graph.edges.some(
                                  (e) =>
                                    e.from === node.id &&
                                    e.outcome === "branch" &&
                                    e.to === v.id,
                                ),
                            )
                            .map((v) => ({ value: v.id, label: v.name })),
                        ]}
                        onValueChange={(to) => to && addBranch(node.id, to)}
                      />
                    </div>
                  )}
                  {node.kind !== "end" && node.kind !== "parallel" && (
                    <div
                      className="wf-form wf-outcomes"
                      role="group"
                      aria-label="Routes"
                    >
                      <h3>Routes</h3>
                      {nodeOutcomes(node).map((outcome) => (
                        <Field
                          key={outcome}
                          label={
                            outcome === "item"
                              ? "Body starts at"
                              : outcome === "done"
                                ? "After completion"
                                : outcome.replaceAll("_", " ")
                          }
                        >
                          <Select
                            aria-label={`Route ${outcome}`}
                            value={
                              graph.edges.find(
                                (e) =>
                                  e.from === selected && e.outcome === outcome,
                              )?.to ?? ""
                            }
                            options={[
                              { value: "", label: "Choose step" },
                              ...graph.nodes
                                .filter((v) => v.kind !== "start")
                                .map((v) => ({
                                  value: v.id,
                                  label: v.name,
                                })),
                            ]}
                            onValueChange={(v) => setEdge(selected, outcome, v)}
                          />
                        </Field>
                      ))}
                    </div>
                  )}
                  {canRemoveStep(node.id) && (
                    <Button
                      variant="ghost"
                      className="wf-remove"
                      onClick={() => {
                        removeStep(node.id);
                      }}
                    >
                      <TrashIcon size={14} />
                      {node.kind === "parallel" || node.kind === "join"
                        ? "Remove block"
                        : isLoop(node)
                          ? "Remove block"
                          : "Remove step"}
                    </Button>
                  )}
                </fieldset>
              )}
            </div>
          </aside>
        )}
      </div>
    </section>
  );
}

/** Problems grouped by the step they belong to; rows jump to that step. */
function ValidationList({
  problems,
  graph,
  onSelect,
}: {
  problems: DefinitionProblem[];
  graph: WorkflowGraph;
  onSelect: (id: string) => void;
}) {
  if (!problems.length)
    return (
      <p className="wf-validation-ok">
        <CheckIcon size={14} />
        Ready to publish
      </p>
    );
  const groups = new Map<string | null, DefinitionProblem[]>();
  for (const p of problems)
    groups.set(p.nodeId, [...(groups.get(p.nodeId) ?? []), p]);
  return (
    <div className="wf-validation">
      {[...groups].map(([nodeId, list]) => {
        const target = graph.nodes.find((n) => n.id === nodeId);
        return (
          <section key={nodeId ?? "workflow"}>
            <h3>{target?.name ?? "Workflow"}</h3>
            {list.map((p, i) => (
              <Button
                key={i}
                variant="plain"
                className="wf-problem"
                disabled={!target}
                onClick={() => target && onSelect(target.id)}
              >
                {p.message}
              </Button>
            ))}
          </section>
        );
      })}
    </div>
  );
}
