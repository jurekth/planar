import type { ReactElement } from "react";
import { fixtureView } from "@/features/workspace";
/** Mock-only actions mutate local WorkspaceProvider state; no backend commands are sent. */
import { Presence } from "@/components/presence";
import { workflowPresence } from "@/mocks/workflows";
import { Discussion } from "@/components/discussion";
import { toast } from "@/components/toast";
import {
  advanceSimulation,
  startSimulation,
  type SimulationState,
} from "@/lib/simulation";
import { createFileRoute, Link } from "@tanstack/react-router";
import {
  lazy,
  Suspense,
  useCallback,
  useMemo,
  useEffect,
  useRef,
  useState,
} from "react";
import { applyNodeChanges } from "@xyflow/react";
import { useWorkspace } from "@/mocks/workspace-store";
import { policies, triggerCandidates, tasks } from "@/mocks/workspace";
import {
  artifactTypes,
  connect,
  createNode,
  diffVersions,
  nodeTypes,
  parseWorkflow,
  serializeWorkflow,
  validateWorkflow,
} from "@/lib/workflow";
import { ViewHeader } from "@/components/view-layout";
import { PageLoading, PageState } from "@/components/page-state";
import { Dialog } from "@newfront/ui/components/dialog";
import { WorkflowRuns } from "@/components/workflows/run-list";
import { NodeInspector } from "@/components/workflows/inspector";
import type {
  WorkflowDefinition,
  WorkflowNode,
  WorkflowRun,
} from "@/types/workspace";
import type { CanvasNode } from "@/components/workflows/graph";
const Graph = lazy(() => import("@/components/workflows/graph"));
export const Route = createFileRoute("/_authenticated/workflow/$workflowId")({
  validateSearch: (search: Record<string, unknown>): { version?: number } => ({
    version:
      Number.isSafeInteger(Number(search.version)) && Number(search.version) > 0
        ? Number(search.version)
        : undefined,
  }),
  component: fixtureView(WorkflowEditor, "Workflow"),
});
function WorkflowEditor(): ReactElement {
  const { workflowId } = Route.useParams();
  const s = useWorkspace();
  const { version } = Route.useSearch();
  const original = s.workflows.find((w) => w.id === workflowId);
  const pinned = version
    ? s.versions.find(
        (v) => v.workflowId === workflowId && v.version === version,
      )
    : undefined;
  return original && (!version || pinned) ? (
    <Editor
      key={`${workflowId}:${version || "draft"}`}
      initial={pinned?.definition || original}
      readonlyVersion={version}
    />
  ) : (
    <PageState
      kind="missing"
      title="Workflow unavailable"
      description="Choose an available workflow or published version. Samples require ?mock=1."
    />
  );
}
function Editor({
  initial,
  readonlyVersion,
}: {
  initial: WorkflowDefinition;
  readonlyVersion?: number;
}) {
  const s = useWorkspace();
  const [historyState, setHistoryState] = useState({
    entries: [structuredClone(initial)],
    cursor: 0,
  });
  const { entries: history, cursor } = historyState;
  const setCursor = (update: number | ((previous: number) => number)) =>
    setHistoryState((state) => ({
      ...state,
      cursor: typeof update === "function" ? update(state.cursor) : update,
    }));
  const d = history[cursor]!;
  const [selected, setSelected] = useState<string>(d.nodes[0]?.id || "");
  const [selection, setSelection] = useState<string[]>([]);
  const [edgeId, setEdgeId] = useState<string>();
  const [outline, setOutline] = useState(true);
  const [heatmap, setHeatmap] = useState<"off" | "cost" | "wait" | "failures">(
    "off",
  );
  const [add, setAdd] = useState(false);
  const [addSearch, setAddSearch] = useState("");
  const [preconnect, setPreconnect] = useState<string>();
  const [insertEdgeId, setInsertEdgeId] = useState<string>();
  const [changelog, setChangelog] = useState("");
  const [conflict, setConflict] = useState(false);
  const [versionsOpen, setVersionsOpen] = useState(false);
  const [compare, setCompare] = useState<number>();
  const [json, setJson] = useState<string>();
  const [jsonError, setJsonError] = useState("");

  const [simulation, setSimulation] = useState<SimulationState>();
  const [sample, setSample] = useState("Greeting fallback");
  const [sampleSource, setSampleSource] = useState("ISS-1");
  const clipboard = useRef<WorkflowNode[]>([]);
  const canEdit =
    s.mock &&
    !readonlyVersion &&
    s.currentUser.role !== "Viewer" &&
    (s.currentUser.role === "Admin" ||
      s.currentUser.teamIds.includes(d.teamId));
  const policy = policies.find((p) => p.id === d.policyId);
  const issues = useMemo(() => validateWorkflow(d, policy), [d, policy]);
  const blocking = issues.some((i) => i.severity === "error");
  const canPublish =
    canEdit &&
    (d.workType === "standard" ||
      s.currentUser.role === "Admin" ||
      s.currentUser.approverRoles.includes(
        d.workType === "security" ? "Security approver" : "Release approver",
      ));
  const recentRuns = s.workflowRuns.filter((r) => r.workflowId === d.id);
  const aggregate: WorkflowRun | undefined =
    heatmap === "off"
      ? undefined
      : {
          id: "aggregate",
          workflowId: d.id,
          version: 0,
          teamId: d.teamId,
          status: "pending",
          origin: { kind: "human", summary: "Aggregate of recent runs" },
          test: true,
          context: {},
          startedAt: d.editedAt,
          budget: d.budget,
          takenEdges: [...new Set(recentRuns.flatMap((r) => r.takenEdges))],
          nodes: d.nodes.map((n) => {
            const results = recentRuns.flatMap((r) =>
              r.nodes.filter((x) => x.nodeId === n.id),
            );
            return {
              nodeId: n.id,
              status:
                heatmap === "failures" &&
                results.some((r) => r.status === "failed")
                  ? "failed"
                  : heatmap === "wait" &&
                      results.some((r) => r.status === "waiting on human")
                    ? "waiting on human"
                    : "pending",
              durationSeconds: results.reduce(
                (sum, r) => sum + r.durationSeconds,
                0,
              ),
              cost: results.reduce((sum, r) => sum + r.cost, 0),
              attempt: 1,
              maxAttempts: 3,
              logs: [],
              toolCalls: [],
              artifacts: [],
              approvals: [],
            };
          }),
        };
  const versions = s.versions
    .filter((v) => v.workflowId === d.id)
    .sort((a, b) => b.version - a.version);
  const latest = versions[0]?.version || 0;
  const version = versions.find((v) => v.version === compare);
  const diff = version ? diffVersions(version.definition, d) : undefined;
  const display = version
    ? {
        ...d,
        nodes: [
          ...d.nodes,
          ...version.definition.nodes.filter(
            (n) => !d.nodes.some((x) => x.id === n.id),
          ),
        ],
        edges: [
          ...d.edges,
          ...version.definition.edges.filter(
            (e) => !d.edges.some((x) => x.id === e.id),
          ),
        ],
      }
    : d;
  const commit = useCallback(
    (next: WorkflowDefinition) => {
      if (!canEdit) return;
      // Keep entries and cursor atomic when graph changes arrive in one batch.
      setHistoryState((state) => ({
        entries: [
          ...state.entries.slice(0, state.cursor + 1),
          { ...next, status: "draft", editedAt: new Date().toISOString() },
        ],
        cursor: state.cursor + 1,
      }));
    },
    [canEdit],
  );
  const quickAdd = useCallback((id: string) => {
    setPreconnect(id);
    setInsertEdgeId(undefined);
    setAdd(true);
  }, []);
  const insertOnEdge = useCallback(
    (id: string) => {
      const edge = d.edges.find((e) => e.id === id);
      if (edge) {
        setPreconnect(edge.source);
        setInsertEdgeId(id);
        setAdd(true);
      }
    },
    [d.edges],
  );
  useEffect(() => {
    if (!canEdit) return;
    s.setWorkflows((definitions) =>
      definitions.map((definition) =>
        definition.id === d.id ? structuredClone(d) : definition,
      ),
    );
  }, [d, canEdit, s.setWorkflows]);
  function addNode(type: WorkflowNode["type"]) {
    const n = createNode(type);
    n.position = {
      x:
        (d.nodes.find((n) => n.id === (preconnect || selected))?.position.x ||
          0) + 280,
      y: 0,
    };
    commit({
      ...d,
      nodes: [...d.nodes, n],
      edges: insertEdgeId
        ? d.edges.flatMap((e) =>
            e.id === insertEdgeId
              ? [{ ...e, target: n.id }, connect(n.id, e.target)]
              : [e],
          )
        : preconnect
          ? [...d.edges, connect(preconnect, n.id)]
          : d.edges,
    });
    setSelected(n.id);
    setAdd(false);
    setPreconnect(undefined);
    setInsertEdgeId(undefined);
  }
  function remove() {
    if (edgeId) {
      commit({ ...d, edges: d.edges.filter((e) => e.id !== edgeId) });
      setEdgeId(undefined);
      return;
    }
    const ids = selection.length > 1 ? selection : [selected];
    const removable = d.nodes
      .filter((n) => ids.includes(n.id) && !n.lockedByPolicy)
      .map((n) => n.id);
    commit({
      ...d,
      nodes: d.nodes.filter((n) => !removable.includes(n.id)),
      edges: d.edges.filter(
        (e) => !removable.includes(e.source) && !removable.includes(e.target),
      ),
    });
  }
  function duplicate(paste = false) {
    const nodes = paste
      ? clipboard.current
      : d.nodes.filter((n) =>
          (selection.length > 1 ? selection : [selected]).includes(n.id),
        );
    const mapping = new Map(nodes.map((n) => [n.id, crypto.randomUUID()]));
    const copies = nodes.map((n) => ({
      ...structuredClone(n),
      id: mapping.get(n.id)!,
      name: `${n.name} copy`,
      lockedByPolicy: undefined,
      position: { x: n.position.x + 32, y: n.position.y + 120 },
    }));
    commit({
      ...d,
      nodes: [...d.nodes, ...copies],
      edges: [
        ...d.edges,
        ...d.edges
          .filter((e) => mapping.has(e.source) && mapping.has(e.target))
          .map((e) => ({
            ...e,
            id: crypto.randomUUID(),
            source: mapping.get(e.source)!,
            target: mapping.get(e.target)!,
          })),
      ],
    });
  }
  useEffect(() => {
    const key = (e: KeyboardEvent) => {
      const target = e.target;
      if (
        target instanceof HTMLElement &&
        (target.matches("input,textarea,select,[contenteditable]") ||
          target.closest("dialog"))
      )
        return;
      const cmd = e.metaKey || e.ctrlKey;
      if (e.key === "/") {
        e.preventDefault();
        setAdd(true);
      }
      if (
        e.key === "ArrowDown" ||
        e.key === "ArrowRight" ||
        e.key === "ArrowUp" ||
        e.key === "ArrowLeft"
      ) {
        setSelection([]);
        const index = d.nodes.findIndex((n) => n.id === selected);
        const nextId =
          d.nodes[
            (index +
              (e.key === "ArrowDown" || e.key === "ArrowRight" ? 1 : -1) +
              d.nodes.length) %
              d.nodes.length
          ]?.id || "";
        setSelected(nextId);
        document
          .querySelector<HTMLButtonElement>(
            `[data-outline-node="${CSS.escape(nextId)}"]`,
          )
          ?.focus();
        e.preventDefault();
        e.stopPropagation();
      }
      if (
        e.key === "Enter" &&
        (target === document.body ||
          (target instanceof HTMLElement &&
            (target.closest(".react-flow__node") ||
              target.matches("[data-outline-node]"))))
      ) {
        e.preventDefault();
        document
          .querySelector<HTMLInputElement>(".workflow-inspector input")
          ?.focus();
      }
      if (!canEdit) return;
      if (cmd && e.key === "z") {
        e.preventDefault();
        setCursor((c) =>
          e.shiftKey ? Math.min(history.length - 1, c + 1) : Math.max(0, c - 1),
        );
      }
      if (cmd && e.key === "y") {
        e.preventDefault();
        setCursor((c) => Math.min(history.length - 1, c + 1));
      }
      if (e.key === "Delete" || e.key === "Backspace") {
        e.preventDefault();
        remove();
      }
      if (cmd && e.key === "c") {
        clipboard.current = structuredClone(
          d.nodes.filter((n) =>
            (selection.length > 1 ? selection : [selected]).includes(n.id),
          ),
        );
      }
      if (cmd && e.key === "v") {
        e.preventDefault();
        duplicate(true);
      }
      if (cmd && e.key === "d") {
        e.preventDefault();
        duplicate();
      }
      if (e.key === "c" && !cmd) {
        setPreconnect(selected);
        setAdd(true);
      }
    };
    window.addEventListener("keydown", key, true);
    return () => window.removeEventListener("keydown", key, true);
  });
  useEffect(() => {
    const command = (event: Event) => {
      const detail = (event as CustomEvent).detail;
      if (detail.type === "add" && canEdit) setAdd(true);
      if (detail.type === "goto") setSelected(detail.id);
    };
    window.addEventListener("ayumi-workflow-command", command);
    return () => window.removeEventListener("ayumi-workflow-command", command);
  }, [canEdit]);
  const node = d.nodes.find((n) => n.id === selected),
    edge = d.edges.find((e) => e.id === edgeId);
  function publish() {
    if (!canPublish || blocking || !changelog.trim()) return;
    const def = { ...structuredClone(d), status: "published" as const };
    s.setVersions((vs) => [
      ...vs,
      {
        id: crypto.randomUUID(),
        workflowId: d.id,
        version: latest + 1,
        definition: def,
        changelog,
        publishedBy: s.userId,
        publishedAt: new Date().toISOString(),
      },
    ]);
    s.setWorkflows((ws) => ws.map((w) => (w.id === d.id ? def : w)));
    setHistoryState((state) => ({
      ...state,
      entries: state.entries.map((w, i) => (i === state.cursor ? def : w)),
    }));
    toast(`Published local version ${latest + 1}`);
    setChangelog("");
  }
  function step(outcome: string) {
    if (!simulation) return;
    const next = advanceSimulation(d, simulation, outcome);
    setSimulation(next);
    setSelected(next.node);
  }
  return (
    <section>
      <ViewHeader
        title={d.name}
        subtitle={
          readonlyVersion
            ? `Published v${readonlyVersion} · read only`
            : `${d.status} · v${latest}`
        }
        actions={
          <>
            {readonlyVersion && (
              <Link
                to="/workflow/$workflowId"
                params={{ workflowId: d.id }}
                search={{ version: undefined }}
                className="tab-pill"
              >
                Open current draft
              </Link>
            )}
            <button className="tab-pill" onClick={() => setVersionsOpen(true)}>
              Versions
            </button>
            <button
              className="tab-pill"
              disabled={!canPublish || blocking}
              onClick={() => setVersionsOpen(true)}
            >
              Publish
            </button>
          </>
        }
      />
      <div className="sample-notice">
        Local definition editor · no execution engine connected.{" "}
        {readonlyVersion
          ? "Published snapshots are immutable. "
          : !canEdit
            ? "View only: your role cannot edit this team’s workflow. "
            : ""}{" "}
        {
          s.workflowRuns.filter(
            (r) =>
              r.workflowId === d.id &&
              r.version < latest &&
              !["succeeded", "failed", "canceled"].includes(r.status),
          ).length
        }{" "}
        runs pinned to older versions.
      </div>
      <div className="list-toolbar flex-wrap gap-2">
        <button className="tab-pill" onClick={() => setOutline((o) => !o)}>
          {outline ? "Graph" : "Outline"}
        </button>
        <details>
          <summary className="tab-pill">More actions</summary>
          <div className="display-menu">
            <details>
              <summary className="tab-pill">Node palette</summary>
              <div className="display-menu">
                {nodeTypes.map((type) => (
                  <button
                    key={type}
                    className="sidebar-link"
                    disabled={!canEdit}
                    onClick={() => addNode(type)}
                  >
                    {type}
                  </button>
                ))}
              </div>
            </details>
            <select
              className="pipeline-filter"
              aria-label="Workflow heatmap"
              value={heatmap}
              onChange={(e) => setHeatmap(e.target.value as typeof heatmap)}
            >
              <option value="off">Heatmap off</option>
              <option value="cost">Total cost across runs</option>
              <option value="wait">Human wait duration across runs</option>
              <option value="failures">Failed nodes across runs</option>
            </select>
            <button
              className="tab-pill"
              disabled={!canEdit}
              onClick={() => {
                setPreconnect(undefined);
                setAdd(true);
              }}
            >
              + Add node
            </button>
            <button
              className="tab-pill"
              disabled={!canEdit}
              onClick={() =>
                void import("@/lib/workflow-layout").then(
                  ({ layoutWorkflow }) => commit(layoutWorkflow(d)),
                )
              }
            >
              Tidy
            </button>
            <button
              className="tab-pill"
              disabled={!canEdit || !cursor}
              onClick={() => setCursor((c) => c - 1)}
            >
              Undo
            </button>
            <button
              className="tab-pill"
              disabled={!canEdit || cursor >= history.length - 1}
              onClick={() => setCursor((c) => c + 1)}
            >
              Redo
            </button>
            <button
              className="tab-pill"
              disabled={!canEdit}
              onClick={() => duplicate()}
            >
              Duplicate
            </button>
            <button
              className="tab-pill"
              disabled={!canEdit || !!node?.lockedByPolicy}
              title={
                node?.lockedByPolicy
                  ? `Required by ${node.lockedByPolicy} policy`
                  : undefined
              }
              onClick={remove}
            >
              Delete
            </button>
            <button
              className="tab-pill"
              onClick={() => {
                setJson(serializeWorkflow(d));
                setJsonError("");
              }}
            >
              Import / export
            </button>
          </div>
        </details>
        <button
          className="tab-pill"
          onClick={() => {
            const n = d.nodes.find((n) => n.type === "trigger");
            if (n) setSimulation(startSimulation(d));
          }}
        >
          Simulate
        </button>
        <details className="workflow-problems">
          <summary>
            {issues.length ? `${issues.length} issues` : "No issues"}
          </summary>
          {issues.map((i) => (
            <button
              key={i.id}
              data-severity={i.severity}
              onClick={() => i.nodeId && setSelected(i.nodeId)}
            >
              {i.severity} · {i.message}
            </button>
          ))}
        </details>
      </div>
      <div className="workflow-layout">
        <div>
          {outline ? (
            <ol className="workflow-outline" aria-label="Workflow outline">
              {d.nodes.map((n, i) => (
                <li key={n.id} className="flex items-center gap-2">
                  <input
                    type="checkbox"
                    aria-label={`Select node ${n.name}`}
                    checked={selection.includes(n.id)}
                    onChange={(e) =>
                      setSelection((ids) =>
                        e.target.checked
                          ? [...ids, n.id]
                          : ids.filter((id) => id !== n.id),
                      )
                    }
                  />
                  <button
                    data-outline-node={n.id}
                    aria-pressed={selected === n.id}
                    onClick={() => {
                      setSelected(n.id);
                      setEdgeId(undefined);
                    }}
                  >
                    <span className="row-id">{i + 1}</span>
                    <span>
                      {n.name}
                      <small className="block row-meta">
                        {n.type} →{" "}
                        {d.edges
                          .filter((e) => e.source === n.id)
                          .map(
                            (e) =>
                              `${e.outcome}: ${d.nodes.find((n) => n.id === e.target)?.name}`,
                          )
                          .join(", ")}
                      </small>
                    </span>
                  </button>
                </li>
              ))}
            </ol>
          ) : (
            <Suspense fallback={<PageLoading />}>
              <Graph
                definition={display}
                run={aggregate}
                heatmap={heatmap === "off" ? false : heatmap}
                changes={diff}
                editable={canEdit && !version}
                onQuickAdd={quickAdd}
                onLayout={commit}
                selectedId={selected}
                selectedIds={selection}
                onSelect={(id) => {
                  setSelected(id);
                  setEdgeId(undefined);
                }}
                onEdgeClick={setEdgeId}
                onEdgeInsert={insertOnEdge}
                onSelectionChange={(ids) =>
                  setSelection((previous) =>
                    previous.join() === ids.join() ? previous : ids,
                  )
                }
                onConnect={(c) => {
                  if (c.source && c.target)
                    commit({
                      ...d,
                      edges: [
                        ...d.edges,
                        {
                          ...connect(c.source, c.target),
                          sourcePort:
                            c.sourceHandle && c.sourceHandle !== "out"
                              ? c.sourceHandle
                              : undefined,
                          targetPort:
                            c.targetHandle && c.targetHandle !== "in"
                              ? c.targetHandle
                              : undefined,
                        },
                      ],
                    });
                }}
                onConnectEnd={(_, state) => {
                  if (!state.isValid && state.fromNode) {
                    setPreconnect(state.fromNode.id);
                    setAdd(true);
                  }
                }}
                onNodesChange={(changes) => {
                  const moves = changes.filter(
                    (c) => c.type === "position" && c.position,
                  );
                  if (!moves.length) return;
                  const temp: CanvasNode[] = d.nodes.map((n) => ({
                    id: n.id,
                    position: n.position,
                    data: {
                      node: n,
                      direction: "LR",
                      incoming: [],
                      outgoing: [],
                    },
                  }));
                  const updated = applyNodeChanges(moves, temp);
                  commit({
                    ...d,
                    nodes: d.nodes.map((n) => ({
                      ...n,
                      position:
                        updated.find((u) => u.id === n.id)?.position ||
                        n.position,
                    })),
                  });
                }}
                onEdgesChange={(changes) => {
                  const removed = changes
                    .filter((c) => c.type === "remove")
                    .map((c) => c.id);
                  if (removed.length)
                    commit({
                      ...d,
                      edges: d.edges.filter((e) => !removed.includes(e.id)),
                    });
                }}
              />
            </Suspense>
          )}
        </div>
        <aside className="workflow-inspector" aria-label="Node inspector">
          <h2>{edge ? "Connection" : node?.name || "Workflow properties"}</h2>
          {edge ? (
            <fieldset disabled={!canEdit} className="workspace-form">
              <label>
                Outcome
                <input
                  value={edge.outcome}
                  onChange={(e) =>
                    commit({
                      ...d,
                      edges: d.edges.map((x) =>
                        x.id === edge.id
                          ? { ...x, outcome: e.target.value }
                          : x,
                      ),
                    })
                  }
                />
              </label>
              <label>
                Condition
                <input
                  value={edge.condition || ""}
                  onChange={(e) =>
                    commit({
                      ...d,
                      edges: d.edges.map((x) =>
                        x.id === edge.id
                          ? { ...x, condition: e.target.value }
                          : x,
                      ),
                    })
                  }
                />
              </label>
              <label>
                Artifacts
                <input
                  value={edge.artifacts.join(", ")}
                  onChange={(e) =>
                    commit({
                      ...d,
                      edges: d.edges.map((x) =>
                        x.id === edge.id
                          ? {
                              ...x,
                              artifacts: e.target.value
                                .split(",")
                                .map((v) => v.trim()),
                            }
                          : x,
                      ),
                    })
                  }
                />
              </label>
              <button
                className="tab-pill"
                onClick={() => {
                  setPreconnect(edge.source);
                  setInsertEdgeId(edge.id);
                  setAdd(true);
                }}
              >
                + Insert node on edge
              </button>
              <button
                className="tab-pill"
                onClick={() => {
                  commit({
                    ...d,
                    edges: d.edges.filter((e) => e.id !== edge.id),
                  });
                  setEdgeId(undefined);
                }}
              >
                Delete connection
              </button>
            </fieldset>
          ) : (
            node && (
              <NodeInspector
                node={node}
                definition={d}
                disabled={!canEdit}
                onChange={(n) =>
                  commit({
                    ...d,
                    nodes: d.nodes.map((x) => (x.id === n.id ? n : x)),
                  })
                }
              />
            )
          )}
          <details className="mt-6">
            <summary>Workflow settings</summary>
            <fieldset disabled={!canEdit} className="workspace-form mt-3">
              <label>
                Name
                <input
                  value={d.name}
                  onChange={(e) => commit({ ...d, name: e.target.value })}
                />
              </label>
              <label>
                Policy
                <select
                  value={d.policyId}
                  onChange={(e) => commit({ ...d, policyId: e.target.value })}
                >
                  {policies.map((p) => (
                    <option key={p.id} value={p.id}>
                      {p.name}
                    </option>
                  ))}
                </select>
              </label>
              <label>
                Budget ($)
                <input
                  type="number"
                  value={d.budget}
                  onChange={(e) =>
                    commit({ ...d, budget: Number(e.target.value) })
                  }
                />
              </label>
              <label>
                Work type
                <select
                  value={d.workType}
                  onChange={(e) =>
                    commit({
                      ...d,
                      workType: e.target
                        .value as WorkflowDefinition["workType"],
                    })
                  }
                >
                  {["standard", "security", "production"].map((t) => (
                    <option key={t}>{t}</option>
                  ))}
                </select>
              </label>
              <h3>Workflow inputs and variables</h3>
              {d.variables.map((variable, index) => (
                <div key={index} className="workspace-form">
                  <label>
                    Variable name
                    <input
                      value={variable.name}
                      onChange={(e) =>
                        commit({
                          ...d,
                          variables: d.variables.map((v, i) =>
                            i === index ? { ...v, name: e.target.value } : v,
                          ),
                        })
                      }
                    />
                  </label>
                  <label>
                    Type
                    <select
                      value={variable.type}
                      onChange={(e) =>
                        commit({
                          ...d,
                          variables: d.variables.map((v, i) =>
                            i === index
                              ? { ...v, type: e.target.value as typeof v.type }
                              : v,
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
                    Default value
                    <input
                      value={variable.defaultValue || ""}
                      onChange={(e) =>
                        commit({
                          ...d,
                          variables: d.variables.map((v, i) =>
                            i === index
                              ? { ...v, defaultValue: e.target.value }
                              : v,
                          ),
                        })
                      }
                    />
                  </label>
                  <label>
                    <span>
                      <input
                        type="checkbox"
                        checked={variable.required}
                        onChange={(e) =>
                          commit({
                            ...d,
                            variables: d.variables.map((v, i) =>
                              i === index
                                ? { ...v, required: e.target.checked }
                                : v,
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
                      commit({
                        ...d,
                        variables: d.variables.filter((_, i) => i !== index),
                      })
                    }
                  >
                    Remove variable
                  </button>
                </div>
              ))}
              <button
                className="tab-pill"
                onClick={() =>
                  commit({
                    ...d,
                    variables: [
                      ...d.variables,
                      { name: "input", type: "string", required: false },
                    ],
                  })
                }
              >
                Add variable
              </button>
              <button
                className="tab-pill"
                onClick={() => {
                  s.setWorkflows((ws) =>
                    ws.map((w) =>
                      w.id === d.id ? { ...w, status: "archived" } : w,
                    ),
                  );
                  toast("Workflow archived locally");
                }}
              >
                Archive workflow
              </button>
            </fieldset>
          </details>
          <details className="mt-6">
            <summary>Comments and presence</summary>
            <Presence
              memberIds={
                workflowPresence.find((p) => p.workflowId === d.id)
                  ?.memberIds || [s.userId]
              }
            />
            <p className="row-meta mt-2">Local draft editing session.</p>
            <button className="tab-pill" onClick={() => setConflict((c) => !c)}>
              Simulate concurrent edit notice
            </button>
            {conflict && (
              <p role="status" className="sample-notice">
                Another editor changed this workflow (sample revision 4). Your
                draft is preserved; compare versions before saving or
                publishing.
              </p>
            )}
            <Discussion
              targetId={`${d.id}:${edgeId ? "edge" : "node"}:${edgeId || selected}`}
            />
          </details>
        </aside>
      </div>
      {versionsOpen && (
        <Dialog
          title="Versions and publishing"
          onClose={() => setVersionsOpen(false)}
        >
          <div className="screen-body workspace-form">
            {d.workType !== "standard" && (
              <p className="overdue">
                High-risk workflow: requires Admin or appropriate approver role.
                Policy checks block bypass paths.
              </p>
            )}
            <label>
              Changelog
              <input
                value={changelog}
                onChange={(e) => setChangelog(e.target.value)}
              />
            </label>
            <span
              title={
                blocking
                  ? "Resolve blocking validation errors"
                  : !canPublish
                    ? "Your role cannot publish this workflow"
                    : undefined
              }
            >
              <button
                className="tab-pill"
                disabled={!canPublish || blocking || !changelog.trim()}
                onClick={publish}
              >
                Publish immutable v{latest + 1}
              </button>
            </span>
            {versions.map((v) => (
              <div key={v.id} className="activity-thread">
                <p>
                  v{v.version} · {v.changelog}
                </p>
                <p className="row-meta">
                  {v.publishedAt} · {v.publishedBy}
                </p>
                <button
                  className="tab-pill"
                  onClick={() => {
                    setCompare(v.version);
                    setVersionsOpen(false);
                  }}
                >
                  Compare with draft
                </button>
                <button
                  className="tab-pill"
                  disabled={!canEdit}
                  onClick={() => {
                    commit(structuredClone(v.definition));
                    setVersionsOpen(false);
                  }}
                >
                  Restore as draft
                </button>
              </div>
            ))}
          </div>
        </Dialog>
      )}
      {diff && (
        <div className="screen-body">
          <h3>Compared with v{compare}</h3>
          {(["nodes", "edges"] as const).map((key) => (
            <p key={key}>
              {key}: +{diff[key].added.length} / −{diff[key].removed.length} /{" "}
              {diff[key].changed.length} changed ·{" "}
              {[
                ...diff[key].added,
                ...diff[key].removed,
                ...diff[key].changed,
              ].join(", ") || "No changes"}
            </p>
          ))}
          <button className="tab-pill" onClick={() => setCompare(undefined)}>
            Close comparison
          </button>
        </div>
      )}
      {json !== undefined && (
        <Dialog
          title="Workflow JSON · schema v1"
          onClose={() => setJson(undefined)}
        >
          <div className="screen-body workspace-form">
            <textarea
              aria-label="Workflow JSON"
              rows={18}
              value={json}
              onChange={(e) => setJson(e.target.value)}
            />
            {jsonError && <p role="alert">{jsonError}</p>}
            <button
              className="tab-pill"
              disabled={!canEdit}
              onClick={() => {
                try {
                  const imported = parseWorkflow(json);
                  commit({ ...imported, id: d.id, teamId: d.teamId });
                  setJson(undefined);
                } catch (e) {
                  setJsonError((e as Error).message);
                }
              }}
            >
              Import into draft
            </button>
            <button
              className="tab-pill"
              onClick={() => {
                const blob = new Blob([json], { type: "application/json" });
                const url = URL.createObjectURL(blob);
                const a = document.createElement("a");
                a.href = url;
                a.download = `${d.id}.json`;
                a.click();
                URL.revokeObjectURL(url);
              }}
            >
              Download JSON
            </button>
          </div>
        </Dialog>
      )}
      {simulation && (
        <Dialog
          title="Simulation · no real work is started"
          onClose={() => setSimulation(undefined)}
        >
          <div className="screen-body workspace-form">
            <label>
              Sample task or event
              <select
                value={sampleSource}
                onChange={(e) => {
                  setSampleSource(e.target.value);
                  setSample(
                    [...triggerCandidates, ...tasks].find(
                      (c) => c.id === e.target.value,
                    )?.title || "",
                  );
                }}
              >
                <optgroup label="Sample issues and events">
                  {triggerCandidates.map((c) => (
                    <option key={c.id} value={c.id}>
                      {c.title}
                    </option>
                  ))}
                </optgroup>
                <optgroup label="Sample tasks">
                  {tasks.map((t) => (
                    <option key={t.id} value={t.id}>
                      {t.title}
                    </option>
                  ))}
                </optgroup>
              </select>
            </label>
            <label>
              Sample issue
              <input
                value={sample}
                onChange={(e) => setSample(e.target.value)}
              />
            </label>
            <label>
              Active simulation step
              <select
                value={simulation.node}
                onChange={(e) =>
                  setSimulation({ ...simulation, node: e.target.value })
                }
              >
                {simulation.active.map((id) => (
                  <option key={id} value={id}>
                    {d.nodes.find((n) => n.id === id)?.name}
                  </option>
                ))}
              </select>
            </label>
            {simulation.notice && <p role="status">{simulation.notice}</p>}
            <h3>{d.nodes.find((n) => n.id === simulation.node)?.name}</h3>
            <p>
              Path: {simulation.path.join(" → ") || "At entry"} · estimated $
              {simulation.cost.toFixed(2)} · {simulation.seconds}s
            </p>
            <p className="row-meta">
              Mock outputs use sample issue “{sample}”. Choose an outcome to
              step through the graph.
            </p>
            {[
              ...new Map(
                d.edges.map((e) => [`${e.source}:${e.outcome}`, e]),
              ).values(),
            ]
              .filter((e) => e.source === simulation.node)
              .map((e) => (
                <button
                  key={e.id}
                  className="tab-pill"
                  onClick={() => step(e.outcome)}
                >
                  {e.outcome} → {d.nodes.find((n) => n.id === e.target)?.name}
                </button>
              ))}
            {d.nodes.find((n) => n.id === simulation.node)?.type === "end" && (
              <p>Simulation complete.</p>
            )}
            <button
              className="tab-pill"
              disabled={!canEdit || blocking}
              onClick={() => {
                const version = latest || 0;
                const id = crypto.randomUUID();
                s.setWorkflowRuns((rs) => [
                  ...rs,
                  {
                    id,
                    workflowId: d.id,
                    teamId: d.teamId,
                    version,
                    definitionSnapshot: structuredClone(d),
                    status: simulation.active.some(
                      (id) =>
                        d.nodes.find((n) => n.id === id)?.type === "checkpoint",
                    )
                      ? "waiting on human"
                      : "running",
                    origin: {
                      kind: "human",
                      workflowId: d.id,
                      summary: "Local test run",
                    },
                    test: true,
                    context: {
                      "issue.title": sample,
                      sampleSource,
                      sample: [...triggerCandidates, ...tasks].find(
                        (c) => c.id === sampleSource,
                      ),
                    },
                    nodes: d.nodes.map((n) => ({
                      nodeId: n.id,
                      status: simulation.active.includes(n.id)
                        ? n.type === "checkpoint"
                          ? "waiting on human"
                          : "running"
                        : simulation.completed.includes(n.id)
                          ? "succeeded"
                          : "pending",
                      durationSeconds: simulation.completed.includes(n.id)
                        ? 30
                        : 0,
                      cost:
                        simulation.completed.includes(n.id) &&
                        n.type === "agent"
                          ? 0.4
                          : 0,
                      attempt: 1,
                      maxAttempts: 3,
                      logs: [],
                      toolCalls: [],
                      artifacts: [],
                      approvals: [],
                    })),
                    takenEdges: simulation.path,
                    startedAt: new Date().toISOString(),
                    budget: d.budget,
                  },
                ]);
                setSimulation(undefined);
              }}
            >
              Create local test run
            </button>
          </div>
        </Dialog>
      )}
      <WorkflowRuns workflowId={d.id} />
      {add && (
        <Dialog
          title={preconnect ? "Add connected node" : "Add node"}
          onClose={() => setAdd(false)}
        >
          <div className="screen-body workspace-form">
            {preconnect && !insertEdgeId && (
              <label>
                Connect to existing node
                <select
                  value=""
                  onChange={(e) => {
                    if (e.target.value) {
                      commit({
                        ...d,
                        edges: [
                          ...d.edges,
                          connect(preconnect, e.target.value),
                        ],
                      });
                      setAdd(false);
                      setPreconnect(undefined);
                    }
                  }}
                >
                  <option value="">Choose target…</option>
                  {d.nodes
                    .filter((n) => n.id !== preconnect && n.type !== "trigger")
                    .map((n) => (
                      <option key={n.id} value={n.id}>
                        {n.name}
                      </option>
                    ))}
                </select>
              </label>
            )}
            <input
              autoFocus
              data-autofocus
              aria-label="Find node type"
              placeholder="Search node types…"
              value={addSearch}
              onChange={(e) => setAddSearch(e.target.value)}
            />
            {nodeTypes
              .filter((t) => t.includes(addSearch.toLowerCase()))
              .map((t) => (
                <button
                  className="data-row text-left"
                  key={t}
                  disabled={!canEdit}
                  onClick={() => addNode(t)}
                >
                  {t}
                </button>
              ))}
          </div>
        </Dialog>
      )}
    </section>
  );
}
