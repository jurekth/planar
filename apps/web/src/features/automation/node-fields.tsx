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
  findOutput,
  isOutputAvailable,
  collectionBindingProblem,
  loopRegions,
  isLoop,
  MAX_FOR_EACH_ITEMS,
  MAX_FOR_EACH_CONCURRENCY,
  fieldPaths,
  sameWorkflowType,
  actionParams,
  runIssueTarget,
  IssueCreateProposalType,
  IssueUpdateProposalType,
  CodeCandidatesType,
  type BindableParam,
  type ActionParam,
  type OutputRef,
  type WorkflowValueType,
  nodeDataOutputs,
  type Input as StepInput,
  type WorkflowNode,
  type WorkflowGraph,
  type Configuration,
  type ActionSchema,
  type OutputSchema,
} from "@newfront/domain";
import type { z } from "zod";
import type { ReactNode } from "react";
import { Checkbox } from "@newfront/ui/components/checkbox";
import {
  Field,
  NumberField,
  FilterFields,
  ResourceSelect,
  ResourceMulti,
} from "./fields";
/** Kinds the Add step menu creates; Start is unique and joins are created with their parallel step. */
export type AddableKind = Exclude<
  WorkflowNode["kind"],
  "start" | "join" | "loop_end"
>;
export function newNode(
  kind: AddableKind,
  items: Configuration[],
): WorkflowNode[] {
  const base = {
    id: crypto.randomUUID(),
    name: kind[0]!.toUpperCase() + kind.slice(1),
    maxIterations: null,
    position: null,
  };
  switch (kind) {
    case "agent":
      return [
        {
          ...base,
          kind,
          agentId: items.find((i) => i.definition.kind === "agent")?.id ?? "",
          instructions: "",
          repositoryIds: [],
          tools: { allowLatestContext: false },
          inputs: [],
          outputs: [],
        },
      ];
    case "parallel": {
      const join = crypto.randomUUID();
      return [
        { ...base, kind, joinId: join },
        {
          ...base,
          id: join,
          name: "Join",
          kind: "join",
          require: "all",
        },
      ];
    }
    case "checkpoint":
      return [
        {
          ...base,
          kind,
          checkpointKind: "decision",
          policyIds: [],
          prompt: "",
          inputs: [],
        },
      ];
    case "condition":
      return [
        {
          ...base,
          kind,
          condition: { kind: "issue", filter: emptyIssueFilter },
        },
      ];
    case "action":
      return [
        {
          ...base,
          kind,
          action: {
            kind: "add_tags",
            issue: runIssueTarget,
            tagIds: { kind: "literal", value: [] },
          },
        },
      ];
    case "for_each":
    case "loop": {
      const endId = crypto.randomUUID();
      return [
        kind === "for_each"
          ? {
              ...base,
              name: "For each",
              kind,
              items: null,
              concurrency: 8,
              endId,
            }
          : { ...base, kind, name: "Repeat", maxIterations: 3, endId },
        {
          ...base,
          id: endId,
          kind: "loop_end",
          name: "Complete",
          inputs: [],
          until: null,
        },
      ];
    }
    case "wait":
      return [
        {
          ...base,
          kind,
          wait: { kind: "duration", seconds: 60 },
          deadlineSeconds: 3600,
        },
      ];
    case "end":
      return [{ ...base, kind, outcome: "succeeded", inputs: [] }];
  }
}
const valueTypeOptions = [
  "string",
  "number",
  "boolean",
  "issue",
  "project",
  "repository",
  "agent",
  "code_change",
  "object",
  "array",
] as const;
const typeKey = (type: WorkflowValueType) =>
  typeof type === "string" ? type : type.kind;
const typeName = (key: string) =>
  key === "code_change"
    ? "Pull request"
    : key === "array"
      ? "List"
      : key[0]!.toUpperCase() + key.slice(1).replaceAll("_", " ");
/** Ready-made, editable output trees for common proposal shapes. */
const outputPresets: { label: string; field: z.infer<typeof OutputSchema> }[] =
  [
    {
      label: "Issue proposals",
      field: {
        name: "issues",
        type: { kind: "array", items: IssueCreateProposalType },
      },
    },
    {
      label: "Issue update",
      field: { name: "proposal", type: IssueUpdateProposalType },
    },
    {
      label: "Code candidates",
      field: { name: "candidate", type: CodeCandidatesType },
    },
  ];
function TypeSelect({
  value,
  onChange,
  label,
  depth = 0,
}: {
  value: WorkflowValueType;
  onChange: (type: WorkflowValueType) => void;
  label: string;
  depth?: number;
}) {
  return (
    <Select
      aria-label={label}
      value={typeKey(value)}
      options={valueTypeOptions
        .filter((t) => depth < 4 || (t !== "object" && t !== "array"))
        .map((t) => ({ value: t, label: typeName(t) }))}
      onValueChange={(type) =>
        onChange(
          type === "object"
            ? { kind: "object", fields: [] }
            : type === "array"
              ? { kind: "array", items: "string" }
              : (type as WorkflowValueType),
        )
      }
    />
  );
}
function TypeDetails({
  type,
  onChange,
  depth,
}: {
  type: WorkflowValueType;
  onChange: (type: WorkflowValueType) => void;
  depth: number;
}) {
  if (typeof type === "string") return null;
  return (
    <div className="wf-type-details">
      {type.kind === "object" ? (
        <Outputs
          label="Fields"
          value={type.fields}
          onChange={(fields) => onChange({ ...type, fields })}
          depth={depth + 1}
        />
      ) : (
        <>
          <Field label="Item type">
            <TypeSelect
              label="Array item type"
              value={type.items}
              onChange={(items) => onChange({ ...type, items })}
              depth={depth + 1}
            />
          </Field>
          <TypeDetails
            type={type.items}
            onChange={(items) => onChange({ ...type, items })}
            depth={depth + 1}
          />
        </>
      )}
    </div>
  );
}
export function Outputs({
  value,
  onChange,
  label = "Outputs",
  depth = 0,
}: {
  value: z.infer<typeof OutputSchema>[];
  onChange: (value: z.infer<typeof OutputSchema>[]) => void;
  label?: string;
  depth?: number;
}) {
  const setType = (index: number, type: WorkflowValueType) =>
    onChange(value.map((o, i) => (i === index ? { ...o, type } : o)));
  return (
    <fieldset
      className="output-fields"
      data-nested={depth > 0 ? "" : undefined}
    >
      <legend>{label}</legend>
      {value.length > 0 && (
        <div className="wf-schema-columns" aria-hidden="true">
          <span>Name</span>
          <span>Type</span>
        </div>
      )}
      {value.map((v, index) => (
        <div key={index} className="wf-value-definition">
          <div className="wf-schema-row">
            <Input
              aria-label={`${label} name ${index + 1}`}
              value={v.name}
              placeholder="field_name"
              autoFocus={!v.name}
              onChange={(e) =>
                onChange(
                  value.map((o, i) =>
                    i === index ? { ...o, name: e.target.value } : o,
                  ),
                )
              }
            />
            <TypeSelect
              label={`${label} type ${index + 1}`}
              value={v.type}
              onChange={(type) => setType(index, type)}
              depth={depth}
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
          <TypeDetails
            type={v.type}
            onChange={(type) => setType(index, type)}
            depth={depth}
          />
        </div>
      ))}
      <div className="wf-field-actions">
        <Button
          variant="ghost"
          onClick={() => onChange([...value, { name: "", type: "string" }])}
        >
          Add{" "}
          {label === "Required inputs"
            ? "input"
            : label.toLowerCase().replace(/s$/, "")}
        </Button>
        {depth === 0 && label === "Outputs" && (
          <Select
            aria-label="Insert preset"
            variant="ghost"
            placeholder="Insert preset"
            value=""
            options={outputPresets.map((p) => ({
              value: p.label,
              label: p.label,
            }))}
            onValueChange={(choice) => {
              const preset = outputPresets.find((p) => p.label === choice);
              if (!preset) return;
              const taken = new Set(value.map((v) => v.name));
              let name = preset.field.name;
              for (let n = 2; taken.has(name); n++)
                name = `${preset.field.name}${n}`;
              onChange([...value, { ...preset.field, name }]);
            }}
          />
        )}
      </div>
    </fieldset>
  );
}
/** Encodes a binding for a Select value. */
export const refKey = (ref: OutputRef | null | undefined) =>
  ref ? [ref.nodeId, ref.output, ...(ref.path ?? [])].join(":") : "";
export function parseRefKey(key: string): OutputRef | null {
  const [nodeId, output, ...path] = key.split(":");
  return nodeId && output
    ? { nodeId, output, ...(path.length ? { path } : {}) }
    : null;
}
const scalar = (type: WorkflowValueType) =>
  type === "string" || type === "number" || type === "boolean";
/**
 * Source choices for an input: every value an earlier step declares, plus
 * the typed fields inside objects and pinned references.
 */
function sourceOptions(
  graph: WorkflowGraph,
  self: string,
  accepts: (type: WorkflowValueType) => boolean = () => true,
) {
  return graph.nodes.flatMap((v) =>
    v.id === self
      ? []
      : nodeDataOutputs(graph, v).flatMap((o) =>
          [{ path: [] as string[], type: o.type }, ...fieldPaths(o.type)]
            .filter((p) => accepts(p.type))
            .map((p) => ({
              value: refKey({ nodeId: v.id, output: o.name, path: p.path }),
              label: `${v.name} · ${[o.name, ...p.path].join(".")}${isOutputAvailable(graph, self, { nodeId: v.id, output: o.name, path: p.path }) ? "" : " (success path required)"}`,
              disabled: !isOutputAvailable(graph, self, {
                nodeId: v.id,
                output: o.name,
                path: p.path,
              }),
            })),
        ),
  );
}
function collectionSourceOptions(graph: WorkflowGraph, self: string) {
  const loop = graph.nodes.find((n) => n.id === self);
  const region = loopRegions(graph).find((r) => r.end?.id === self);
  if (loop?.kind !== "loop_end" || !region) return [];
  return graph.nodes
    .filter((n) => region.body.has(n.id))
    .flatMap((n) =>
      nodeDataOutputs(graph, n).flatMap((output) =>
        [
          { path: [] as string[], type: output.type },
          ...fieldPaths(output.type),
        ].map(({ path }) => {
          const ref = { nodeId: n.id, output: output.name, path };
          const problem = collectionBindingProblem(graph, loop, ref);
          return {
            value: refKey(ref),
            label: `${n.name} · ${[output.name, ...path].join(".")}${problem ? " (success path required)" : ""}`,
            disabled: !!problem,
          };
        }),
      ),
    );
}
/** Values this step receives from earlier steps; each one is drawn as a data route in the graph. */
function Inputs({
  value,
  onChange,
  graph,
  self,
  contracts,
  label,
  collect = false,
}: {
  value: StepInput[];
  onChange: (v: StepInput[]) => void;
  graph: WorkflowGraph;
  self: string;
  contracts?: z.infer<typeof OutputSchema>[];
  label?: string;
  collect?: boolean;
}) {
  const title = label ?? (contracts ? "Return values" : "Inputs");
  return (
    <fieldset className="output-fields">
      <legend>{title}</legend>
      {collect && (
        <p className="wf-muted">One result per item, in input order.</p>
      )}
      {value.map((v, index) => (
        <div className="wf-input-definition" key={index}>
          <div className="wf-input-name">
            <span className="wf-field-caption">Name</span>
            <Input
              aria-label={`${collect ? "Collected field" : "Input"} name ${index + 1}`}
              autoFocus={!v.name}
              value={v.name}
              placeholder="Name"
              readOnly={!!contracts}
              onChange={(e) =>
                onChange(
                  value.map((o, i) =>
                    i === index ? { ...o, name: e.target.value } : o,
                  ),
                )
              }
            />
            {!contracts && (
              <Button
                variant="plain"
                type="button"
                aria-label={`Remove input ${index + 1}`}
                className="icon-button"
                onClick={() => onChange(value.filter((_, i) => i !== index))}
              >
                ×
              </Button>
            )}
          </div>
          <div className="wf-input-source">
            <span className="wf-field-caption">From</span>
            <Select
              aria-label={`${collect ? "Collected field" : "Input"} source ${index + 1}`}
              value={refKey(v.from)}
              options={[
                { value: "", label: "Choose output" },
                ...(collect
                  ? collectionSourceOptions(graph, self)
                  : sourceOptions(graph, self, (type) => {
                      const contract = contracts?.find(
                        (o) => o.name === v.name,
                      );
                      return !contract || sameWorkflowType(contract.type, type);
                    })),
              ]}
              onValueChange={(source) => {
                const from = parseRefKey(source);
                onChange(
                  value.map((o, i) =>
                    i === index
                      ? {
                          name:
                            o.name || from?.path?.at(-1) || from?.output || "",
                          from,
                        }
                      : o,
                  ),
                );
              }}
            />
          </div>
        </div>
      ))}
      {!contracts && (
        <Button
          variant="ghost"
          onClick={() => onChange([...value, { name: "", from: null }])}
        >
          {collect ? "Add collected field" : "Add input"}
        </Button>
      )}
    </fieldset>
  );
}
/**
 * One Action parameter: a fixed value edited in place, or the step output a
 * data wire binds it to. Choosing "Fixed value" (or removing the wire)
 * restores the default fixed value; proposal parameters accept wires only.
 */
function ParamField({
  param,
  graph,
  self,
  onChange,
  children,
}: {
  param: ActionParam;
  graph: WorkflowGraph;
  self: string;
  onChange: (next: BindableParam) => void;
  children?: ReactNode;
}) {
  const bound = param.param.kind === "bound";
  const from = param.param.kind === "bound" ? param.param.from : null;
  return (
    <Field label={param.label}>
      <div className="wf-param">
        <Select
          aria-label={`${param.label} source`}
          value={bound ? refKey(from) : "literal"}
          options={[
            param.wireOnly
              ? { value: "", label: "Connect a step output" }
              : {
                  value: "literal",
                  label: param.name === "issue" ? "Run issue" : "Fixed value",
                },
            ...sourceOptions(graph, self, (type) =>
              sameWorkflowType(param.type, type),
            ),
          ]}
          onValueChange={(key) => {
            const ref = parseRefKey(key);
            onChange(
              ref
                ? { kind: "bound", from: ref }
                : param.wireOnly
                  ? { kind: "bound", from: null }
                  : { kind: "literal", value: null },
            );
          }}
        />
        {!bound && children}
      </div>
    </Field>
  );
}
function ActionFields({
  value: a,
  onChange: set,
  items,
  members,
  repositories,
  graph,
  self,
}: {
  value: z.infer<typeof ActionSchema>;
  onChange: (v: z.infer<typeof ActionSchema>) => void;
  items: Configuration[];
  members: { userId: string; name: string }[];
  repositories: { id: string; name: string }[];
  graph: WorkflowGraph;
  self: string;
}) {
  const kinds = [
    "add_tags",
    "remove_tags",
    "set_status",
    "assign",
    "delegate",
    "comment",
    "create_issues",
    "update_issue",
    "open_pr",
    "update_pr",
    "merge",
    "ci",
    "notify",
    "webhook",
  ];
  const issue = runIssueTarget;
  function change(kind: string) {
    switch (kind) {
      case "add_tags":
      case "remove_tags":
        set({ kind, issue, tagIds: { kind: "literal", value: [] } });
        break;
      case "set_status":
        set({ kind, issue, status: { kind: "literal", value: "active" } });
        break;
      case "assign":
        set({ kind, issue, userId: null });
        break;
      case "delegate":
        set({ kind, issue, agentId: null });
        break;
      case "comment":
        set({ kind, issue, body: { kind: "literal", value: "" } });
        break;
      case "create_issues":
        set({ kind, proposals: { kind: "bound", from: null } });
        break;
      case "update_issue":
        set({ kind, issue, proposal: { kind: "bound", from: null } });
        break;
      case "open_pr":
        set({
          kind,
          repositoryId: null,
          title: "",
          candidate: { kind: "bound", from: null },
        });
        break;
      case "update_pr":
        set({
          kind,
          repositoryId: null,
          codeChange: { kind: "bound", from: null },
          candidate: { kind: "bound", from: null },
        });
        break;
      case "merge":
      case "ci":
        set({ kind, repositoryId: null });
        break;
      case "notify":
        set({ kind, userIds: [], message: { kind: "literal", value: "" } });
        break;
      case "webhook":
        set({ kind, url: "" });
    }
  }
  /** Writes one parameter; a cleared binding falls back to the parameter's default. */
  const setParam = (name: string, next: BindableParam) => {
    if (next.kind === "literal" && next.value === null) {
      const defaults: Record<string, unknown> = {
        issue: "run_issue",
        tagIds: [],
        status: "active",
        body: "",
        message: "",
      };
      next = { kind: "literal", value: defaults[name] };
    }
    set({ ...a, [name]: next } as typeof a);
  };
  const literal = <T,>(name: string, fallback: T): T => {
    const p = actionParams(a).find((v) => v.name === name)?.param;
    return p?.kind === "literal" ? (p.value as T) : fallback;
  };
  const params = actionParams(a);
  const param = (name: string) => params.find((p) => p.name === name)!;
  return (
    <>
      <Field label="Action">
        <Select
          aria-label="Action"
          value={a.kind}
          options={kinds.map((v) => ({
            value: v,
            label:
              (
                { open_pr: "Create PR", update_pr: "Update PR" } as Record<
                  string,
                  string
                >
              )[v] ?? v.replaceAll("_", " "),
          }))}
          onValueChange={change}
        />
      </Field>
      {params.some((p) => p.name === "issue") && (
        <ParamField
          param={param("issue")}
          graph={graph}
          self={self}
          onChange={(next) => setParam("issue", next)}
        />
      )}
      {(a.kind === "add_tags" || a.kind === "remove_tags") && (
        <ParamField
          param={param("tagIds")}
          graph={graph}
          self={self}
          onChange={(next) => setParam("tagIds", next)}
        >
          <ResourceMulti
            label="Action tags"
            kind="tag"
            items={items}
            value={literal<string[]>("tagIds", [])}
            onChange={(tagIds) =>
              setParam("tagIds", { kind: "literal", value: tagIds })
            }
          />
        </ParamField>
      )}
      {a.kind === "set_status" && (
        <ParamField
          param={param("status")}
          graph={graph}
          self={self}
          onChange={(next) => setParam("status", next)}
        >
          <Select
            aria-label="Action status"
            value={literal("status", "active")}
            options={IssueStatusSchema.options.map((v) => ({
              value: v,
              label: v,
            }))}
            onValueChange={(v) =>
              setParam("status", {
                kind: "literal",
                value: IssueStatusSchema.parse(v),
              })
            }
          />
        </ParamField>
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
        <ParamField
          param={param("body")}
          graph={graph}
          self={self}
          onChange={(next) => setParam("body", next)}
        >
          <Textarea
            aria-label="Action comment"
            value={literal("body", "")}
            onChange={(e) =>
              setParam("body", { kind: "literal", value: e.target.value })
            }
          />
        </ParamField>
      )}
      {a.kind === "create_issues" && (
        <ParamField
          param={param("proposals")}
          graph={graph}
          self={self}
          onChange={(next) => setParam("proposals", next)}
        />
      )}
      {a.kind === "update_issue" && (
        <ParamField
          param={param("proposal")}
          graph={graph}
          self={self}
          onChange={(next) => setParam("proposal", next)}
        />
      )}
      {(a.kind === "open_pr" || a.kind === "update_pr") && (
        <>
          {a.kind === "update_pr" && (
            <ParamField
              param={params.find((p) => p.name === "codeChange")!}
              graph={graph}
              self={self}
              onChange={(next) => setParam("codeChange", next)}
            />
          )}
          <ParamField
            param={params.find((p) => p.name === "candidate")!}
            graph={graph}
            self={self}
            onChange={(next) => setParam("candidate", next)}
          />
          {!a.candidate.from && (
            <p className="wf-muted">
              Use the Code candidates output preset on the agent step.
            </p>
          )}
        </>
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
          <ParamField
            param={param("message")}
            graph={graph}
            self={self}
            onChange={(next) => setParam("message", next)}
          >
            <Textarea
              aria-label="Notification message"
              value={literal("message", "")}
              onChange={(e) =>
                setParam("message", { kind: "literal", value: e.target.value })
              }
            />
          </ParamField>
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
  onAddWorker,
}: {
  value: WorkflowNode;
  onChange: (v: WorkflowNode) => void;
  items: Configuration[];
  members: { userId: string; name: string }[];
  repositories: { id: string; name: string }[];
  graph: WorkflowGraph;
  onAddWorker?: () => void;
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
      {n.kind !== "start" &&
        n.kind !== "for_each" &&
        n.kind !== "loop_end" &&
        n.kind !== "join" && (
          <Field
            label={n.kind === "loop" ? "Maximum iterations" : "Iteration bound"}
          >
            <Input
              aria-label="Iteration bound"
              type="number"
              min={1}
              max={1000}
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
        )}
      {n.kind === "start" && (
        <Outputs
          label="Required inputs"
          value={n.parameters}
          onChange={(parameters) => set({ ...n, parameters })}
        />
      )}
      {n.kind === "join" && (
        <Field label="Succeeds when">
          <Select
            aria-label="Join requirement"
            value={n.require}
            options={[
              { value: "all", label: "All branches succeed" },
              { value: "any", label: "Any branch succeeds" },
            ]}
            onValueChange={(v) =>
              set({ ...n, require: v === "any" ? "any" : "all" })
            }
          />
        </Field>
      )}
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
          <label className="wf-check">
            <Checkbox
              aria-label="Can read latest"
              checked={n.tools.allowLatestContext}
              onCheckedChange={(checked) =>
                set({ ...n, tools: { allowLatestContext: checked } })
              }
            />
            Can read latest
          </label>
          <Inputs
            value={n.inputs}
            onChange={(inputs) => set({ ...n, inputs })}
            graph={graph}
            self={n.id}
          />
          <Outputs
            value={n.outputs}
            onChange={(outputs) => set({ ...n, outputs })}
          />
        </>
      )}
      {n.kind === "for_each" && (
        <>
          <Field label="Work items">
            <Select
              aria-label="For each items"
              value={refKey(n.items)}
              options={[
                { value: "", label: "Choose a list" },
                ...sourceOptions(
                  graph,
                  n.id,
                  (type) => typeof type === "object" && type.kind === "array",
                ),
              ]}
              onValueChange={(key) => set({ ...n, items: parseRefKey(key) })}
            />
          </Field>
          <Field label="Execution">
            <Select
              aria-label="Collection execution"
              value={n.concurrency === 1 ? "sequential" : "parallel"}
              options={[
                { value: "parallel", label: "In parallel" },
                { value: "sequential", label: "One at a time" },
              ]}
              onValueChange={(mode) =>
                set({ ...n, concurrency: mode === "parallel" ? 8 : 1 })
              }
            />
          </Field>
          <Field label="Concurrent items">
            <Input
              aria-label="Concurrent items"
              type="number"
              min={1}
              max={MAX_FOR_EACH_CONCURRENCY}
              value={n.concurrency || ""}
              onChange={(e) =>
                set({ ...n, concurrency: Number(e.target.value) })
              }
            />
          </Field>
          <Field label="Item limit">
            <Input
              aria-label="Item limit"
              type="number"
              min={1}
              max={MAX_FOR_EACH_ITEMS}
              value={n.maxIterations ?? ""}
              placeholder={String(MAX_FOR_EACH_ITEMS)}
              onChange={(e) =>
                set({
                  ...n,
                  maxIterations: e.target.value ? Number(e.target.value) : null,
                })
              }
            />
          </Field>
        </>
      )}
      {isLoop(n) &&
        onAddWorker &&
        !graph.edges.some((e) => e.from === n.id && e.outcome === "item") && (
          <Button variant="secondary" onClick={onAddWorker}>
            Add body step
          </Button>
        )}
      {n.kind === "loop_end" && (
        <>
          <Inputs
            label="Collected fields"
            collect
            value={n.inputs}
            onChange={(inputs) => set({ ...n, inputs })}
            graph={graph}
            self={n.id}
          />
          {graph.nodes.some(
            (owner) => owner.kind === "loop" && owner.endId === n.id,
          ) && (
            <Field label="Stop when">
              <Select
                aria-label="Repeat stopping condition"
                value={refKey(n.until)}
                options={[
                  { value: "", label: "After maximum iterations" },
                  ...collectionSourceOptions(graph, n.id).filter((option) => {
                    const ref = parseRefKey(option.value);
                    return ref && findOutput(graph, ref)?.type === "boolean";
                  }),
                ]}
                onValueChange={(key) => set({ ...n, until: parseRefKey(key) })}
              />
            </Field>
          )}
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
          <Inputs
            label="Review values"
            value={n.inputs}
            onChange={(inputs) => set({ ...n, inputs })}
            graph={graph}
            self={n.id}
          />
        </>
      )}
      {n.kind === "action" && (
        <ActionFields
          value={n.action}
          onChange={(action) => set({ ...n, action })}
          items={items}
          members={members}
          repositories={repositories}
          graph={graph}
          self={n.id}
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
                  value={
                    n.condition.nodeId
                      ? refKey({
                          nodeId: n.condition.nodeId,
                          output: n.condition.output,
                          path: n.condition.path,
                        })
                      : ""
                  }
                  options={[
                    { value: "", label: "Choose output" },
                    ...sourceOptions(graph, n.id, scalar),
                  ]}
                  onValueChange={(v) => {
                    const ref = parseRefKey(v);
                    const o = ref ? findOutput(graph, ref) : undefined;
                    set({
                      ...n,
                      condition: {
                        kind: "output",
                        nodeId: ref?.nodeId ?? "",
                        output: ref?.output ?? "",
                        path: ref?.path,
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
      {n.kind === "end" && n.outcome === "succeeded" && (
        <Inputs
          value={n.inputs}
          onChange={(inputs) => set({ ...n, inputs })}
          self={n.id}
          graph={graph}
          contracts={graph.outputs}
        />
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
                inputs:
                  v === "succeeded"
                    ? graph.outputs.map((output) => ({
                        name: output.name,
                        from:
                          n.inputs.find((i) => i.name === output.name)?.from ??
                          null,
                      }))
                    : [],
              })
            }
          />
        </Field>
      )}
    </>
  );
}
