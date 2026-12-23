import { z } from "zod";

export const MAX_WORKFLOW_LIST_ITEMS = 1000;

export const WorkflowResourceKindSchema = z.enum([
  "issue",
  "project",
  "repository",
  "agent",
  "code_change",
]);
export type WorkflowResourceKind = z.infer<typeof WorkflowResourceKindSchema>;
export type WorkflowValueType =
  | "string"
  | "number"
  | "boolean"
  | WorkflowResourceKind
  | { kind: "object"; fields: WorkflowField[] }
  | { kind: "array"; items: WorkflowValueType };
export type WorkflowField = { name: string; type: WorkflowValueType };
export const WorkflowFieldNameSchema = z
  .string()
  .regex(/^[a-zA-Z][a-zA-Z0-9_]{0,63}$/);
export const WorkflowValueTypeSchema: z.ZodType<WorkflowValueType> = z.lazy(
  () =>
    z.union([
      z.enum([
        "string",
        "number",
        "boolean",
        ...WorkflowResourceKindSchema.options,
      ]),
      z
        .object({
          kind: z.literal("object"),
          fields: z
            .array(WorkflowFieldSchema)
            .max(50)
            .refine(
              (fields) =>
                new Set(fields.map((f) => f.name)).size === fields.length,
              "Field names must be unique",
            ),
        })
        .strict(),
      z
        .object({ kind: z.literal("array"), items: WorkflowValueTypeSchema })
        .strict(),
    ]),
);
export const WorkflowFieldSchema: z.ZodType<WorkflowField> = z
  .object({ name: WorkflowFieldNameSchema, type: WorkflowValueTypeSchema })
  .strict();
export const WorkflowValueSchema = z.json();
export type WorkflowValue = z.infer<typeof WorkflowValueSchema>;
export const WorkflowValuesSchema = z.record(
  WorkflowFieldNameSchema,
  WorkflowValueSchema,
);
export type WorkflowValues = z.infer<typeof WorkflowValuesSchema>;

const commit = z.string().regex(/^[a-f0-9]{40}$/);
const positive = z.number().int().positive();
/**
 * Reference values name the exact version they were supplied at. Admission
 * pins manual and trigger inputs; Actions return new references for the
 * versions they commit. Nothing downstream ever reads "latest" implicitly.
 */
export const PinnedReferenceSchemas = {
  issue: z
    .object({ kind: z.literal("issue"), id: z.uuid(), version: positive })
    .strict(),
  project: z
    .object({ kind: z.literal("project"), id: z.uuid(), revision: positive })
    .strict(),
  repository: z
    .object({ kind: z.literal("repository"), id: z.uuid() })
    .strict(),
  agent: z.object({ kind: z.literal("agent"), id: z.uuid() }).strict(),
  code_change: z
    .object({
      kind: z.literal("code_change"),
      id: z.uuid(),
      repositoryId: z.uuid(),
      baseRevision: commit,
      headRevision: commit,
    })
    .strict(),
} satisfies Record<WorkflowResourceKind, z.ZodType>;
export const PinnedReferenceSchema = z.discriminatedUnion("kind", [
  PinnedReferenceSchemas.issue,
  PinnedReferenceSchemas.project,
  PinnedReferenceSchemas.repository,
  PinnedReferenceSchemas.agent,
  PinnedReferenceSchemas.code_change,
]);
export type PinnedReference = z.infer<typeof PinnedReferenceSchema>;
/** What a person picks before admission pins it: identity only. */
const identityReference = (kind: WorkflowResourceKind) =>
  z.object({ kind: z.literal(kind), id: z.uuid() }).strict();

/** Stable key for one version of one referenced entity. */
export function referenceKey(ref: PinnedReference): string {
  switch (ref.kind) {
    case "issue":
      return `issue:${ref.id}@${ref.version}`;
    case "project":
      return `project:${ref.id}@${ref.revision}`;
    case "code_change":
      return `code_change:${ref.id}@${ref.headRevision}`;
    default:
      return `${ref.kind}:${ref.id}`;
  }
}

/**
 * Each reference kind exposes a fixed typed field set read from its pinned
 * version. Binding paths and Conditions resolve against these; agents read
 * full snapshots through their tools instead. Issues can belong to several
 * projects, so they expose `projects`; an unassigned issue has assignee "".
 */
export const referenceFields: Record<WorkflowResourceKind, WorkflowField[]> = {
  issue: [
    { name: "title", type: "string" },
    { name: "status", type: "string" },
    { name: "tags", type: { kind: "array", items: "string" } },
    { name: "assignee", type: "string" },
    { name: "projects", type: { kind: "array", items: "string" } },
    { name: "version", type: "number" },
  ],
  project: [
    { name: "name", type: "string" },
    { name: "revision", type: "number" },
  ],
  code_change: [
    { name: "repository", type: "string" },
    { name: "title", type: "string" },
    { name: "state", type: "string" },
    { name: "baseRevision", type: "string" },
    { name: "headRevision", type: "string" },
  ],
  repository: [{ name: "name", type: "string" }],
  agent: [{ name: "name", type: "string" }],
};
/** Typed field values of one pinned reference, captured when it was pinned or committed. */
export const ReferenceSnapshotSchema = z
  .object({
    key: z.string().min(1),
    fields: z.record(z.string(), WorkflowValueSchema),
  })
  .strict();
export type ReferenceSnapshot = z.infer<typeof ReferenceSnapshotSchema>;

export function isResourceKind(
  type: WorkflowValueType,
): type is WorkflowResourceKind {
  return (
    typeof type === "string" &&
    WorkflowResourceKindSchema.safeParse(type).success
  );
}
export function workflowTypeLabel(type: WorkflowValueType): string {
  if (typeof type === "string") return type.replaceAll("_", " ");
  return type.kind === "array"
    ? `list of ${workflowTypeLabel(type.items)}`
    : "object";
}
export function sameWorkflowType(
  a: WorkflowValueType,
  b: WorkflowValueType,
): boolean {
  if (typeof a === "string" || typeof b === "string") return a === b;
  if (a.kind !== b.kind) return false;
  if (a.kind === "array" && b.kind === "array")
    return sameWorkflowType(a.items, b.items);
  if (a.kind === "object" && b.kind === "object")
    return (
      a.fields.length === b.fields.length &&
      a.fields.every((field) => {
        const other = b.fields.find((f) => f.name === field.name);
        return !!other && sameWorkflowType(field.type, other.type);
      })
    );
  return false;
}
/** Type of a field path inside a value; objects and references expose fields, lists do not. */
export function typeAtPath(
  type: WorkflowValueType,
  path: readonly string[],
): WorkflowValueType | undefined {
  let current: WorkflowValueType | undefined = type;
  for (const name of path) {
    if (!current) return undefined;
    const fields: WorkflowField[] | undefined = isResourceKind(current)
      ? referenceFields[current]
      : typeof current === "object" && current.kind === "object"
        ? current.fields
        : undefined;
    current = fields?.find((f) => f.name === name)?.type;
  }
  return current;
}
/** Every selectable field path of a type, for pickers. */
export function fieldPaths(
  type: WorkflowValueType,
  prefix: string[] = [],
  depth = 0,
): { path: string[]; type: WorkflowValueType }[] {
  if (depth > 4) return [];
  const fields = isResourceKind(type)
    ? referenceFields[type]
    : typeof type === "object" && type.kind === "object"
      ? type.fields
      : [];
  return fields.flatMap((field) => [
    { path: [...prefix, field.name], type: field.type },
    ...(isResourceKind(field.type)
      ? []
      : fieldPaths(field.type, [...prefix, field.name], depth + 1)),
  ]);
}

/**
 * All declared fields are required. `pinned` (the default, and the only form
 * that ever reaches execution) requires versioned references; `identity` is
 * what a person submits before admission pins it. References never carry a
 * client supplied entity snapshot; the server resolves ownership.
 */
export function matchesWorkflowValue(
  type: WorkflowValueType,
  value: unknown,
  mode: "pinned" | "identity" = "pinned",
): value is WorkflowValue {
  if (type === "string")
    return typeof value === "string" && value.length <= 20000;
  if (type === "number")
    return typeof value === "number" && Number.isFinite(value);
  if (type === "boolean") return typeof value === "boolean";
  if (typeof type === "string")
    return (
      mode === "pinned" ? PinnedReferenceSchemas[type] : identityReference(type)
    ).safeParse(value).success;
  if (type.kind === "array")
    return (
      Array.isArray(value) &&
      value.length <= MAX_WORKFLOW_LIST_ITEMS &&
      value.every((v) => matchesWorkflowValue(type.items, v, mode))
    );
  if (!value || typeof value !== "object" || Array.isArray(value)) return false;
  const record = value as Record<string, unknown>;
  return (
    Object.keys(record).length === type.fields.length &&
    type.fields.every(
      (field) =>
        Object.hasOwn(record, field.name) &&
        matchesWorkflowValue(field.type, record[field.name], mode),
    )
  );
}
export function workflowValuesProblems(
  fields: WorkflowField[],
  values: Record<string, unknown>,
  mode: "pinned" | "identity" = "pinned",
): string[] {
  return [
    ...Object.keys(values)
      .filter((name) => !fields.some((f) => f.name === name))
      .map((name) => `Unknown input ${name}`),
    ...fields.flatMap((field) =>
      !Object.hasOwn(values, field.name)
        ? [`${field.name} is required`]
        : !matchesWorkflowValue(field.type, values[field.name], mode)
          ? [`${field.name} must be ${workflowTypeLabel(field.type)}`]
          : [],
    ),
  ];
}
/** Maps every reference inside a typed value, e.g. to pin identities at admission. */
export async function mapReferences(
  type: WorkflowValueType,
  value: WorkflowValue,
  map: (
    kind: WorkflowResourceKind,
    ref: { kind: string; id: string },
  ) => Promise<WorkflowValue>,
): Promise<WorkflowValue> {
  if (isResourceKind(type))
    return map(type, value as { kind: string; id: string });
  if (typeof type === "string") return value;
  if (type.kind === "array")
    return Promise.all(
      (value as WorkflowValue[]).map((item) =>
        mapReferences(type.items, item, map),
      ),
    );
  const record = value as Record<string, WorkflowValue>;
  const entries: [string, WorkflowValue][] = [];
  for (const field of type.fields)
    entries.push([
      field.name,
      await mapReferences(field.type, record[field.name]!, map),
    ]);
  return Object.fromEntries(entries);
}
/** Every pinned reference inside a typed value. */
export function workflowReferences(
  type: WorkflowValueType,
  value: WorkflowValue,
): PinnedReference[] {
  if (isResourceKind(type)) {
    const parsed = PinnedReferenceSchemas[type].safeParse(value);
    return parsed.success ? [parsed.data as PinnedReference] : [];
  }
  if (typeof type === "string") return [];
  if (type.kind === "array")
    return Array.isArray(value)
      ? value.flatMap((item) => workflowReferences(type.items, item))
      : [];
  return value && typeof value === "object" && !Array.isArray(value)
    ? type.fields.flatMap((field) =>
        workflowReferences(field.type, value[field.name]!),
      )
    : [];
}
